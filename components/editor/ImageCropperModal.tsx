'use client'

import React, { useState, useRef, useEffect } from 'react'
import { ZoomIn, ZoomOut, RotateCcw, X, Check, Loader2 } from 'lucide-react'

interface ImageCropperModalProps {
  src: string
  aspectRatio?: number // e.g. 1 for square/circle, 16/9 for landscape
  cropShape?: 'circle' | 'rect'
  onCrop: (blob: Blob) => void
  onClose: () => void
  title?: string
}

export function ImageCropperModal({
  src,
  aspectRatio = 1,
  cropShape = 'circle',
  onCrop,
  onClose,
  title = 'Sesuaikan Posisi Foto'
}: ImageCropperModalProps) {
  const [scale, setScale] = useState(1.2)
  const [position, setPosition] = useState({ x: 0, y: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 })
  const [imageLoaded, setImageLoaded] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [currentShape, setCurrentShape] = useState<'circle' | 'rect' | 'oval' | 'pentagon'>(
    cropShape === 'circle' ? 'circle' : (cropShape === 'rect' ? 'rect' : 'circle')
  )

  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)

  // Viewport display dimensions in CSS pixels
  const viewWidth = 280
  const currentAspectRatio = currentShape === 'oval' ? 1.5 : (currentShape === 'circle' || currentShape === 'pentagon' ? 1 : aspectRatio)
  const viewHeight = viewWidth / currentAspectRatio

  // Reset states when source changes
  useEffect(() => {
    setScale(1.2)
    setPosition({ x: 0, y: 0 })
    setImageLoaded(false)
    setError(null)
  }, [src])

  // Start zoomed so the photo fills the frame (like object-fit: cover).
  // Otherwise portrait/landscape photos get saved with white bars.
  const getCoverScale = () => {
    const img = imageRef.current
    if (!img || !img.naturalWidth || !img.naturalHeight) return 1.2
    const fit = Math.min(viewWidth / img.naturalWidth, viewHeight / img.naturalHeight)
    const cover = Math.max(viewWidth / img.naturalWidth, viewHeight / img.naturalHeight)
    return Math.min(Math.max(cover / fit, 1), 4)
  }

  useEffect(() => {
    if (!imageLoaded) return
    setScale(getCoverScale())
    setPosition({ x: 0, y: 0 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [imageLoaded, currentAspectRatio])

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    setIsDragging(true)
    setDragStart({ x: e.clientX - position.x, y: e.clientY - position.y })
    if (containerRef.current) {
      containerRef.current.setPointerCapture(e.pointerId)
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return
    e.preventDefault()
    
    // Boundary calculations can be done here, but simple panning is more fluid
    setPosition({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    })
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    setIsDragging(false)
    if (containerRef.current) {
      containerRef.current.releasePointerCapture(e.pointerId)
    }
  }

  const handleZoomIn = () => {
    setScale(prev => Math.min(prev + 0.1, 4))
  }

  const handleZoomOut = () => {
    setScale(prev => Math.max(prev - 0.1, 1))
  }

  const handleReset = () => {
    setScale(getCoverScale())
    setPosition({ x: 0, y: 0 })
  }

  const handleApply = async () => {
    if (!imageRef.current) return
    setIsProcessing(true)

    try {
      const img = imageRef.current
      const canvas = document.createElement('canvas')
      
      // We set target width for high res
      const targetWidth = currentAspectRatio === 1 ? 500 : 1200
      const targetHeight = targetWidth / currentAspectRatio
      
      canvas.width = targetWidth
      canvas.height = targetHeight
      
      const ctx = canvas.getContext('2d')
      if (!ctx) throw new Error('Could not get canvas context')

      // Clear background for transparent WebP support
      ctx.clearRect(0, 0, targetWidth, targetHeight)
      if (currentShape === 'rect') {
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(0, 0, targetWidth, targetHeight)
      }

      // Clip canvas context to matching shapes
      ctx.save()
      ctx.beginPath()
      if (currentShape === 'circle') {
        ctx.arc(targetWidth / 2, targetHeight / 2, targetWidth / 2, 0, Math.PI * 2)
        ctx.clip()
      } else if (currentShape === 'oval') {
        ctx.ellipse(targetWidth / 2, targetHeight / 2, targetWidth / 2, targetHeight / 2, 0, 0, Math.PI * 2)
        ctx.clip()
      } else if (currentShape === 'pentagon') {
        ctx.moveTo(targetWidth * 0.5, 0)
        ctx.lineTo(targetWidth, targetHeight * 0.38)
        ctx.lineTo(targetWidth * 0.82, targetHeight)
        ctx.lineTo(targetWidth * 0.18, targetHeight)
        ctx.lineTo(0, targetHeight * 0.38)
        ctx.closePath()
        ctx.clip()
      }

      // Calculate source image fitting
      const naturalWidth = img.naturalWidth
      const naturalHeight = img.naturalHeight
      
      // Calculate fit scale factor (matching object-fit: contain)
      const fitScale = Math.min(viewWidth / naturalWidth, viewHeight / naturalHeight)
      
      // Apply scale and translation matching the CSS display
      const currentWidth = naturalWidth * fitScale * scale
      const currentHeight = naturalHeight * fitScale * scale
      
      // Calculate top-left corner coordinates relative to CSS viewport
      const displayX = viewWidth / 2 + position.x - currentWidth / 2
      const displayY = viewHeight / 2 + position.y - currentHeight / 2
      
      // Project to high-resolution canvas size
      const ratio = targetWidth / viewWidth
      
      ctx.drawImage(
        img,
        displayX * ratio,
        displayY * ratio,
        currentWidth * ratio,
        currentHeight * ratio
      )
      
      ctx.restore()

      canvas.toBlob((blob) => {
        if (blob) {
          onCrop(blob)
        } else {
          setError('Gagal memproses file gambar.')
          setIsProcessing(false)
        }
      }, 'image/webp', 0.85) // High-quality webp compression
    } catch (err) {
      console.error(err)
      setError('Terjadi kesalahan saat memotong gambar. Coba format gambar lain.')
      setIsProcessing(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 animate-fade-in">
      <div className="relative bg-white border border-slate-200 text-slate-900 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200">
          <h3 className="font-semibold text-sm tracking-wide text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-100 text-slate-400 hover:text-slate-700 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Viewport Box */}
        <div className="relative flex items-center justify-center p-6 bg-slate-50 min-h-[300px]">
          {/* Crop Boundary */}
          <div
            ref={containerRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`relative overflow-hidden cursor-move bg-slate-100 border border-slate-200 select-none touch-none`}
            style={{
              width: `${viewWidth}px`,
              height: `${viewHeight}px`,
              borderRadius: currentShape === 'circle' || currentShape === 'oval' ? '50%' : '12px',
              clipPath: currentShape === 'pentagon' ? 'polygon(50% 0%, 100% 38%, 82% 100%, 18% 100%, 0% 38%)' : 'none',
              boxShadow: currentShape !== 'pentagon' ? '0 0 0 9999px rgba(15, 23, 42, 0.45)' : 'none'
            }}
          >
            <img
              ref={imageRef}
              src={src}
              alt="Crop Source"
              onLoad={() => setImageLoaded(true)}
              className="absolute pointer-events-none select-none origin-center"
              style={{
                transform: `translate(${position.x}px, ${position.y}px) scale(${scale})`,
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                opacity: imageLoaded ? 1 : 0,
                transition: isDragging ? 'none' : 'transform 0.15s ease-out, opacity 0.3s ease'
              }}
            />
          </div>

          {!imageLoaded && (
            <div className="absolute inset-0 flex items-center justify-center">
              <Loader2 className="animate-spin text-emerald-600" size={24} />
            </div>
          )}
        </div>

        {/* Controls */}
        <div className="p-4 border-t border-slate-200 bg-white flex flex-col gap-4">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-600 text-xs px-3 py-2 rounded-lg text-center font-medium animate-fade-in">
              {error}
            </div>
          )}

          {/* Shape Selector */}
          <div className="flex flex-col gap-1.5">
            <span className="text-slate-500 text-xs font-semibold">Pilih Bentuk Masker:</span>
            <div className="grid grid-cols-4 gap-2">
              {[
                { id: 'circle', label: 'Bulat' },
                { id: 'oval', label: 'Oval' },
                { id: 'pentagon', label: 'Segilima' },
                { id: 'rect', label: 'Persegi' }
              ].map(shape => (
                <button
                  key={shape.id}
                  type="button"
                  onClick={() => setCurrentShape(shape.id as any)}
                  className={`py-1.5 px-2 rounded-lg text-xs font-semibold border transition-all ${
                    currentShape === shape.id
                      ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {shape.label}
                </button>
              ))}
            </div>
          </div>

          {/* Zoom Slider */}
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleZoomOut}
              className="text-slate-400 hover:text-slate-900 transition-colors"
            >
              <ZoomOut size={16} />
            </button>
            <input
              type="range"
              min="1"
              max="4"
              step="0.01"
              value={scale}
              onChange={(e) => setScale(parseFloat(e.target.value))}
              className="flex-1 h-1 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
            />
            <button
              type="button"
              onClick={handleZoomIn}
              className="text-slate-400 hover:text-slate-900 transition-colors"
            >
              <ZoomIn size={16} />
            </button>
          </div>

          {/* Action Row */}
          <div className="flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors"
            >
              <RotateCcw size={12} />
              Reset
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-slate-700 transition-colors"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleApply}
                disabled={!imageLoaded || isProcessing}
                className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-200 disabled:text-emerald-50 text-xs font-semibold text-white transition-colors shadow-lg shadow-emerald-950/10"
              >
                {isProcessing ? (
                  <>
                    <Loader2 size={13} className="animate-spin" />
                    Memproses...
                  </>
                ) : (
                  <>
                    <Check size={13} />
                    Gunakan Foto
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes fadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-fade-in {
          animation: fadeIn 0.2s ease-out forwards;
        }
      `}} />
    </div>
  )
}
