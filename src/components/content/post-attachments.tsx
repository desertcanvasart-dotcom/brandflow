'use client'

import { useRef } from 'react'
import Image from 'next/image'
import { ArrowLeft, Hash, ImagePlus, Loader2, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useFileUpload } from '@/hooks/use-file-upload'
import { POST_IMAGE_MAX_BYTES, POST_IMAGE_TYPES, POST_IMAGES_MAX, isVideoUrl } from '@/lib/content/media'
import { parseHashtags } from '@/lib/content/hashtags'

/**
 * Images and hashtags for one post. Controlled: nothing is saved until the
 * editor's Save, together with the copy, so one edit is one version and
 * reopens review at most once.
 */
export function PostAttachments({
  mediaUrls,
  onMediaChange,
  hashtags,
  onHashtagsChange,
  onUploadingChange,
}: {
  mediaUrls: string[]
  onMediaChange: (update: (current: string[]) => string[]) => void
  hashtags: string
  onHashtagsChange: (value: string) => void
  onUploadingChange: (uploading: boolean) => void
}) {
  const inputRef = useRef<HTMLInputElement>(null)
  const { upload, uploading } = useFileUpload()

  async function addFiles(files: File[]) {
    const room = POST_IMAGES_MAX - mediaUrls.length
    if (files.length > room) toast.error(`A post can have up to ${POST_IMAGES_MAX} images.`)
    onUploadingChange(true)
    try {
      // One at a time, so they keep the order they were picked in.
      for (const file of files.slice(0, room)) {
        if (!(POST_IMAGE_TYPES as readonly string[]).includes(file.type)) {
          toast.error(`${file.name}: use a JPG, PNG or GIF image.`)
          continue
        }
        try {
          const url = await upload(file, { folder: 'content', maxSizeBytes: POST_IMAGE_MAX_BYTES })
          onMediaChange((current) => [...current, url])
        } catch (err) {
          toast.error(`${file.name}: ${err instanceof Error ? err.message : 'Upload failed'}`)
        }
      }
    } finally {
      onUploadingChange(false)
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {mediaUrls.map((url, i) => (
          <div key={url} className="group/media relative h-20 w-20 overflow-hidden rounded-md border bg-muted">
            {isVideoUrl(url) ? (
              <video src={url} className="h-full w-full object-cover" muted />
            ) : (
              <Image src={url} alt={`Image ${i + 1}`} width={80} height={80} unoptimized className="h-full w-full object-cover" />
            )}
            <button
              type="button"
              aria-label={`Remove image ${i + 1}`}
              className="absolute right-0.5 top-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black"
              onClick={() => onMediaChange((current) => current.filter((u) => u !== url))}
            >
              <X className="h-3 w-3" />
            </button>
            {i > 0 && (
              <button
                type="button"
                aria-label={`Move image ${i + 1} earlier`}
                className="absolute bottom-0.5 left-0.5 rounded-full bg-black/60 p-0.5 text-white hover:bg-black"
                onClick={() =>
                  onMediaChange((current) => {
                    const at = current.indexOf(url)
                    if (at < 1) return current
                    const next = [...current]
                    next[at] = current[at - 1]
                    next[at - 1] = url
                    return next
                  })
                }
              >
                <ArrowLeft className="h-3 w-3" />
              </button>
            )}
          </div>
        ))}
        {mediaUrls.length < POST_IMAGES_MAX && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-20 w-20 flex-col gap-1 border-dashed text-[10px]"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
          >
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
            {uploading ? 'Uploading' : 'Add images'}
          </Button>
        )}
        <input
          ref={inputRef}
          type="file"
          accept={POST_IMAGE_TYPES.join(',')}
          multiple
          className="hidden"
          onChange={(e) => {
            const files = Array.from(e.target.files ?? [])
            // Reset so picking the same file again still fires.
            e.target.value = ''
            if (files.length) void addFiles(files)
          }}
        />
      </div>

      <div className="flex items-center gap-2">
        <Hash className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
        <input
          type="text"
          aria-label="Hashtags"
          value={hashtags}
          onChange={(e) => onHashtagsChange(e.target.value)}
          onBlur={() => onHashtagsChange(parseHashtags(hashtags).join(' '))}
          placeholder="Hashtags, e.g. aswan nile felucca"
          className="h-7 flex-1 rounded-md border border-input bg-background px-2 text-xs"
        />
      </div>
    </div>
  )
}
