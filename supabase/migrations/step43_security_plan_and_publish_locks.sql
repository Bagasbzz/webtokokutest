-- STEP 43: Security - kunci kolom paket/status toko, batas paket Free, dan jalur publish.
-- Semua aturan berupa trigger supaya berlaku apa pun nama/isi RLS policy yang aktif.
-- service_role (API server) dan platform admin tetap bebas.

CREATE OR REPLACE FUNCTION public.is_privileged_writer()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.role() = 'service_role' OR public.is_platform_admin(auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.store_is_pro(p_store_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.stores
    WHERE id = p_store_id
      AND plan = 'pro'
      AND (plan_expires_at IS NULL OR plan_expires_at > now())
  );
$$;

-- 1. Seller tidak boleh mengubah paket, status aktif (suspend admin), domain kustom, atau pemilik toko.
--    Template dikunci setelah publish untuk paket Free.
CREATE OR REPLACE FUNCTION public.prevent_store_admin_field_client_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() THEN
    RETURN NEW;
  END IF;

  IF OLD.plan IS DISTINCT FROM NEW.plan
    OR OLD.plan_expires_at IS DISTINCT FROM NEW.plan_expires_at
    OR OLD.pro_started_at IS DISTINCT FROM NEW.pro_started_at
    OR OLD.pro_notes IS DISTINCT FROM NEW.pro_notes
    OR OLD.is_active IS DISTINCT FROM NEW.is_active
    OR OLD.custom_domain IS DISTINCT FROM NEW.custom_domain
    OR OLD.seller_id IS DISTINCT FROM NEW.seller_id THEN
    RAISE EXCEPTION 'Kolom paket/status/domain toko hanya bisa diubah admin platform';
  END IF;

  IF OLD.template IS DISTINCT FROM NEW.template
    AND OLD.is_published
    AND NOT public.store_is_pro(OLD.id) THEN
    RAISE EXCEPTION 'Paket Gratis mengunci template setelah toko dipublish';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_store_admin_field_client_update_trigger ON public.stores;
CREATE TRIGGER prevent_store_admin_field_client_update_trigger
  BEFORE UPDATE ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_store_admin_field_client_update();

-- 2. Toko baru dari client: satu seller satu toko, paket selalu mulai dari Free tanpa domain kustom.
CREATE OR REPLACE FUNCTION public.normalize_store_admin_fields_on_client_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() THEN
    RETURN NEW;
  END IF;

  IF EXISTS (SELECT 1 FROM public.stores WHERE seller_id = NEW.seller_id) THEN
    RAISE EXCEPTION 'Akun ini sudah memiliki toko';
  END IF;

  NEW.plan := 'free';
  NEW.plan_expires_at := NULL;
  NEW.pro_started_at := NULL;
  NEW.pro_notes := NULL;
  NEW.custom_domain := NULL;
  NEW.is_active := true;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS normalize_store_admin_fields_on_client_insert_trigger ON public.stores;
CREATE TRIGGER normalize_store_admin_fields_on_client_insert_trigger
  BEFORE INSERT ON public.stores
  FOR EACH ROW
  EXECUTE FUNCTION public.normalize_store_admin_fields_on_client_insert();

-- Kunci juga di level index (menahan double-submit onboarding lewat service role).
-- Dilewati kalau data lama sudah punya seller dengan >1 toko; bersihkan dulu lalu jalankan ulang.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT seller_id FROM public.stores GROUP BY seller_id HAVING count(*) > 1
  ) THEN
    CREATE UNIQUE INDEX IF NOT EXISTS stores_one_per_seller_idx ON public.stores(seller_id);
  ELSE
    RAISE NOTICE 'stores_one_per_seller_idx dilewati: ada seller dengan lebih dari satu toko';
  END IF;
END $$;

-- 3. Batas paket Free: 15 produk aktif, 3 kategori aktif (sinkron dengan FREE_PLAN_LIMITS di lib/plan.ts).
CREATE OR REPLACE FUNCTION public.enforce_free_plan_product_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() OR NOT COALESCE(NEW.is_active, true) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND COALESCE(OLD.is_active, true) AND OLD.store_id = NEW.store_id THEN
    RETURN NEW;
  END IF;

  IF NOT public.store_is_pro(NEW.store_id) AND (
    SELECT count(*) FROM public.products
    WHERE store_id = NEW.store_id AND is_active = true AND id <> NEW.id
  ) >= 15 THEN
    RAISE EXCEPTION 'Paket Gratis maksimal 15 produk aktif. Upgrade Pro untuk produk unlimited.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_free_plan_product_limit_trigger ON public.products;
CREATE TRIGGER enforce_free_plan_product_limit_trigger
  BEFORE INSERT OR UPDATE OF is_active, store_id ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_plan_product_limit();

CREATE OR REPLACE FUNCTION public.enforce_free_plan_category_limit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() OR NOT COALESCE(NEW.is_active, true) THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND COALESCE(OLD.is_active, true) AND OLD.store_id = NEW.store_id THEN
    RETURN NEW;
  END IF;

  IF NOT public.store_is_pro(NEW.store_id) AND (
    SELECT count(*) FROM public.product_categories
    WHERE store_id = NEW.store_id AND is_active = true AND id <> NEW.id
  ) >= 3 THEN
    RAISE EXCEPTION 'Paket Gratis maksimal 3 kategori aktif. Upgrade Pro untuk kategori unlimited.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_free_plan_category_limit_trigger ON public.product_categories;
CREATE TRIGGER enforce_free_plan_category_limit_trigger
  BEFORE INSERT OR UPDATE OF is_active, store_id ON public.product_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_free_plan_category_limit();

-- 4. Konten tayang (is_draft = false) hanya boleh ditulis lewat API publish yang menjalankan moderasi.
CREATE OR REPLACE FUNCTION public.prevent_live_customization_client_write()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  IF (TG_OP = 'DELETE' AND OLD.is_draft = false)
    OR (TG_OP <> 'DELETE' AND NEW.is_draft = false)
    OR (TG_OP = 'UPDATE' AND OLD.is_draft = false) THEN
    RAISE EXCEPTION 'Konten tayang hanya bisa diubah lewat tombol Publish';
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS prevent_live_customization_client_write_trigger ON public.template_customizations;
CREATE TRIGGER prevent_live_customization_client_write_trigger
  BEFORE INSERT OR UPDATE OR DELETE ON public.template_customizations
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_live_customization_client_write();

-- 5. Edit nama/deskripsi produk oleh seller mengembalikan produk ke pending_review sampai discan ulang
--    (nama trigger diawali zz_ supaya jalan setelah trigger step38 yang membandingkan OLD/NEW status).
CREATE OR REPLACE FUNCTION public.reset_product_moderation_on_client_content_edit()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF public.is_privileged_writer() THEN
    RETURN NEW;
  END IF;

  IF (OLD.nama IS DISTINCT FROM NEW.nama OR OLD.deskripsi IS DISTINCT FROM NEW.deskripsi)
    AND OLD.moderation_status IN ('safe', 'flagged') THEN
    NEW.moderation_status := 'pending_review';
    NEW.moderation_reason := 'Menunggu pemeriksaan moderasi otomatis.';
    NEW.moderation_checked_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS zz_reset_product_moderation_on_client_content_edit_trigger ON public.products;
CREATE TRIGGER zz_reset_product_moderation_on_client_content_edit_trigger
  BEFORE UPDATE OF nama, deskripsi ON public.products
  FOR EACH ROW
  EXECUTE FUNCTION public.reset_product_moderation_on_client_content_edit();
