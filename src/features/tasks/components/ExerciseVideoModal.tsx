"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";
import { useEffect } from "react";

type VideoPlatform =
  | "youtube"
  | "vimeo"
  | "instagram"
  | "tiktok"
  | "facebook"
  | "dailymotion"
  | "file"
  | "generic";

type VideoOrientation = "landscape" | "portrait";

type VideoPlayerMeta = {
  mode: "html5" | "iframe";
  src: string;
  platform: VideoPlatform;
  orientation: VideoOrientation;
};

export function getVideoPlayerMeta(url?: string | null): VideoPlayerMeta | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  let parsed: URL | null = null;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      mode: "html5",
      src: trimmed,
      platform: "file",
      orientation: "landscape",
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  const rawPath = parsed.pathname;
  const pathname = rawPath.toLowerCase();

  if (pathname.startsWith("/shorts/")) {
    const parts = rawPath.split("/").filter(Boolean);
    const id = parts[1] || null;
    const embed = id ? `https://www.youtube.com/embed/${id}` : trimmed;

    return {
      mode: "iframe",
      src: embed,
      platform: "youtube",
      orientation: "portrait",
    };
  }

  if (hostname.includes("youtube.com") || hostname.includes("youtu.be")) {
    let videoId: string | null = null;

    if (hostname.includes("youtu.be")) {
      videoId = rawPath.replace("/", "");
    } else if (parsed.searchParams.get("v")) {
      videoId = parsed.searchParams.get("v");
    }

    const embedSrc = videoId ? `https://www.youtube.com/embed/${videoId}` : trimmed;

    return {
      mode: "iframe",
      src: embedSrc,
      platform: "youtube",
      orientation: "landscape",
    };
  }

  if (hostname.includes("vimeo.com")) {
    const parts = rawPath.split("/").filter(Boolean);
    const id = parts[0];
    const embed = id ? `https://player.vimeo.com/video/${id}` : trimmed;

    return {
      mode: "iframe",
      src: embed,
      platform: "vimeo",
      orientation: "landscape",
    };
  }

  if (hostname.includes("instagram.com") || hostname.includes("instagr.am")) {
    const parts = rawPath.split("/").filter(Boolean);
    const type = parts[0];
    const id = parts[1];
    const embedSrc =
      type && id ? `https://www.instagram.com/${type}/${id}/embed` : trimmed;

    return {
      mode: "iframe",
      src: embedSrc,
      platform: "instagram",
      orientation: type?.toLowerCase() === "reel" ? "portrait" : "landscape",
    };
  }

  if (hostname.includes("tiktok.com")) {
    const parts = rawPath.split("/").filter(Boolean);
    const index = parts.findIndex((p) => p.toLowerCase() === "video");
    const id = index !== -1 ? parts[index + 1] : null;
    const embed = id ? `https://www.tiktok.com/embed/v2/${id}` : trimmed;

    return {
      mode: "iframe",
      src: embed,
      platform: "tiktok",
      orientation: "portrait",
    };
  }

  if (hostname.includes("facebook.com") || hostname.includes("fb.watch")) {
    return {
      mode: "iframe",
      src: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(trimmed)}&show_text=false`,
      platform: "facebook",
      orientation: "landscape",
    };
  }

  if (hostname.includes("dailymotion.com") || hostname.includes("dai.ly")) {
    const id = hostname.includes("dai.ly")
      ? rawPath.split("/").filter(Boolean)[0]
      : rawPath.split("/").filter(Boolean).find((part) => part.startsWith("x"));
    return {
      mode: "iframe",
      src: id ? `https://www.dailymotion.com/embed/video/${id}` : trimmed,
      platform: "dailymotion",
      orientation: "landscape",
    };
  }

  return {
    mode: "html5",
    src: trimmed,
    platform: "file",
    orientation: "landscape",
  };
}

type Props = {
  videoModal: {
    title: string;
    mediaUrl: string;
    mediaType: "video" | "image";
  } | null;
  onClose: () => void;
};

export default function ExerciseVideoModal({ videoModal, onClose }: Props) {
  useEffect(() => {
    if (!videoModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [videoModal, onClose]);

  return (
    <AnimatePresence>
      {videoModal && (() => {
        const player = videoModal.mediaType === "video"
          ? getVideoPlayerMeta(videoModal.mediaUrl)
          : null;
        if (videoModal.mediaType === "video" && !player) return null;

        return (
          <motion.div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 sm:p-6"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label={`${videoModal.mediaType === "image" ? "Imagem" : "Vídeo"}: ${videoModal.title}`}
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ type: "spring", damping: 25, stiffness: 300 }}
              className={`w-full ${videoModal.mediaType === "video" && player?.orientation === "portrait" ? "max-w-sm" : "max-w-2xl"} mx-auto bg-surface rounded-2xl overflow-hidden flex flex-col max-h-[78vh] shadow-2xl`}
            >
              {/* Header com drag handle mobile */}
              <div className="shrink-0 border-b border-border-subtle bg-surface px-4 py-3 flex items-center justify-between sticky top-0 z-10">
                <h3 className="text-sm font-semibold truncate pr-4">{videoModal.title}</h3>
                <button
                  onClick={onClose}
                  type="button"
                  aria-label="Fechar visualização de mídia"
                  className="h-8 w-8 rounded-full bg-surface-muted flex items-center justify-center hover:bg-surface-muted/80 transition"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className={`w-full ${videoModal.mediaType === "video" && player?.orientation === "portrait" ? "aspect-[9/16] max-h-[62vh]" : "aspect-video"} bg-black flex items-center justify-center relative`}>
                {videoModal.mediaType === "image" ? (
                  // Use a regular img to support external image URLs outside next/image allowlists.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={videoModal.mediaUrl} alt={videoModal.title} className="max-h-full max-w-full object-contain" />
                ) : player?.mode === "iframe" ? (
                  <iframe
                    src={player.src}
                    title={`Vídeo: ${videoModal.title}`}
                    className="w-full h-full"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    referrerPolicy="strict-origin-when-cross-origin"
                    loading="lazy"
                    allowFullScreen
                  />
                ) : (
                  <video
                    src={player?.src}
                    controls
                    autoPlay
                    playsInline
                    className="h-full max-h-full w-full object-contain"
                  />
                )}
              </div>

              <div className="p-3 bg-surface sm:hidden">
                <p className="text-xs text-muted-foreground text-center">
                  Toque fora ou no X para fechar
                </p>
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
    </AnimatePresence>
  );
}
