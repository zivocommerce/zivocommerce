"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import NextLink from "next/link";
import ArrowBack from "@mui/icons-material/ArrowBack";
import ArrowForward from "@mui/icons-material/ArrowForward";
import { useTranslations } from "next-intl";
import { useSiteSettings } from "@/components/SiteSettingsProvider";
import type { CarouselSlide } from "@/lib/data/site";

const SWIPE_THRESHOLD_PX = 48;
const SLIDE_MS = 10_000;

export default function Carousel({ images }: { images: CarouselSlide[] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const t = useTranslations("frontend.carousel");
  const layout = useSiteSettings().theme?.carouselLayout ?? "immersive";
  const [reducedMotion, setReducedMotion] = useState(false);
  const [focused, setFocused] = useState(false);
  const playing = !reducedMotion && !focused;
  const [showRest, setShowRest] = useState(false);
  const pointerStartX = useRef<number | null>(null);
  const suppressClick = useRef(false);

  useEffect(() => {
    setShowRest(true);
    setReducedMotion(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    );
  }, []);

  if (images.length === 0) return null;

  const goTo = (index: number) => {
    setCurrentIndex(((index % images.length) + images.length) % images.length);
  };

  const goPrev = () => goTo(currentIndex - 1);
  const goNext = () => goTo(currentIndex + 1);

  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary || event.button !== 0) return;
    pointerStartX.current = event.clientX;
    suppressClick.current = false;
  };

  const onPointerUp = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary) return;
    if (pointerStartX.current == null || images.length < 2) {
      pointerStartX.current = null;
      return;
    }
    const deltaX = event.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(deltaX) < SWIPE_THRESHOLD_PX) return;
    suppressClick.current = true;
    if (deltaX < 0) goNext();
    else goPrev();
  };

  const onPointerCancel = () => {
    pointerStartX.current = null;
  };

  const guardSwipeClick = (event: React.MouseEvent) => {
    if (!suppressClick.current || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    suppressClick.current = false;
  };

  return (
    <div
      className="zivo-reel"
      role="region"
      aria-label={t("label")}
      data-layout={layout}
      data-controls={images.length > 1}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
      style={{ touchAction: "pan-y" }}
    >
      <div
        className="zivo-reel-holder"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      >
        {images.map((image, index) => {
          if (!showRest && index !== 0) return null;
          const title = image.title;
          const subtitle = image.subtitle;
          const hasOverlay =
            Boolean(title?.trim()) ||
            Boolean(subtitle?.trim()) ||
            Boolean(image.buttonText?.trim() && image.buttonLink);
          const imageLink =
            !image.buttonText?.trim() && image.buttonLink
              ? image.buttonLink
              : null;

          const media = (
            <div className="zivo-reel-photo-enclose">
              <Image
                src={image.src}
                alt={image.alt}
                fill
                className="zivo-reel-photo"
                sizes="100vw"
                preload={index === 0}
                draggable={false}
              />
            </div>
          );

          return (
            <div
              key={`${image.src}-${index}`}
              inert={index !== currentIndex}
              aria-hidden={index !== currentIndex}
              className={`zivo-reel-glide${hasOverlay ? "" : " zivo-reel-glide--photoarea"}${index === currentIndex ? " zivo-lit" : ""}`}
            >
              {imageLink ? (
                imageLink.startsWith("http") ? (
                  <a
                    href={imageLink}
                    className="zivo-reel-photo-anchor"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={guardSwipeClick}
                    aria-label={image.alt}
                  >
                    {media}
                  </a>
                ) : (
                  <NextLink
                    href={imageLink}
                    className="zivo-reel-photo-anchor"
                    onClick={guardSwipeClick}
                    aria-label={image.alt}
                  >
                    {media}
                  </NextLink>
                )
              ) : (
                media
              )}

              {hasOverlay && (
                <div className="zivo-reel-matter">
                  {title?.trim() ? (
                    <h2 className="zivo-reel-headingtext">{title}</h2>
                  ) : null}
                  {subtitle?.trim() ? (
                    <p className="zivo-reel-subhead">{subtitle}</p>
                  ) : null}
                  {image.buttonText?.trim() && image.buttonLink && (
                    <>
                      {image.buttonLink.startsWith("http") ? (
                        <a
                          href={image.buttonLink}
                          className="zivo-reel-ctl"
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={guardSwipeClick}
                        >
                          {image.buttonText}
                        </a>
                      ) : (
                        <NextLink
                          href={image.buttonLink}
                          className="zivo-reel-ctl"
                          onClick={guardSwipeClick}
                        >
                          {image.buttonText}
                        </NextLink>
                      )}
                    </>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {images.length > 1 && (
        <div
          className="zivo-reel-controls"
          onPointerDown={(event) => event.stopPropagation()}
        >
          <span>{String(currentIndex + 1).padStart(2, "0")}</span>
          <div className="zivo-reel-track">
            {images.map((image, index) => (
              <button
                key={index}
                type="button"
                aria-label={image.title || String(index + 1)}
                aria-current={index === currentIndex ? "true" : undefined}
                onClick={() => goTo(index)}
              >
                <span
                  key={currentIndex}
                  onAnimationEnd={index === currentIndex ? goNext : undefined}
                  style={{
                    transform:
                      index < currentIndex ||
                      (reducedMotion && index === currentIndex)
                        ? "scaleX(1)"
                        : "scaleX(0)",
                    animationDuration: SLIDE_MS + "ms",
                    animationPlayState: playing ? "running" : "paused",
                  }}
                />
              </button>
            ))}
          </div>
          <span>{String(images.length).padStart(2, "0")}</span>
          <button type="button" aria-label={t("prev")} onClick={goPrev}>
            <ArrowBack fontSize="small" />
          </button>
          <button type="button" aria-label={t("next")} onClick={goNext}>
            <ArrowForward fontSize="small" />
          </button>
        </div>
      )}
    </div>
  );
}
