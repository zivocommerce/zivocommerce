import Image from "next/image";
import { Link } from "@/i18n/routing";
import type { ReactNode } from "react";
import HomeSectionEmpty from "@/components/common/HomeSectionEmpty";
import ParallaxBanner from "@/components/common/ParallaxBanner";
import { takeHomeBlockSlots } from "@/lib/banners/positions";
import type { HomeBlock } from "@/lib/data/site";

function BlockLink({
  href,
  className,
  children,
}: {
  href: string;
  className: string;
  children: ReactNode;
}) {
  if (!href) return <div className={className}>{children}</div>;
  if (href.startsWith("http://") || href.startsWith("https://")) {
    return (
      <a className={className} href={href}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className}>
      {children}
    </Link>
  );
}

function CardFrame() {
  return (
    <span className="zivo-piece-anchor-rim" aria-hidden="true">
      <span className="zivo-piece-anchor-rim__stroke zivo-piece-anchor-rim__stroke-head" />
      <span className="zivo-piece-anchor-rim__stroke zivo-piece-anchor-rim__stroke-east" />
      <span className="zivo-piece-anchor-rim__stroke zivo-piece-anchor-rim__stroke-foot" />
      <span className="zivo-piece-anchor-rim__stroke zivo-piece-anchor-rim__stroke-west" />
    </span>
  );
}

function PromoCard({
  block,
  tone,
}: {
  block: HomeBlock;
  tone: "light" | "dark";
}) {
  return (
    <BlockLink
      href={block.href}
      className={`zivo-piece-anchor-tile-v2 ${tone === "light" ? "zivo-piece-anchor-tile--pale" : "zivo-piece-anchor-tile--night"}`}
    >
      <Image
        src={block.imageUrl}
        alt={block.alt}
        className="zivo-piece-anchor-photo"
        fill
        sizes="(max-width: 768px) 100vw, 50vw"
      />
      <CardFrame />
      <div className="zivo-piece-anchor-veil">
        {block.title ? (
          <h3 className="zivo-piece-anchor-headingtext">{block.title}</h3>
        ) : null}
        {block.description ? (
          <p className="zivo-piece-anchor-blurb">{block.description}</p>
        ) : null}
        {block.buttonText ? (
          <span className="zivo-piece-anchor-ctl">{block.buttonText} →</span>
        ) : null}
      </div>
    </BlockLink>
  );
}

export default function HomeBlocks({
  blocks,
  emptyTitle,
  emptyDescription,
}: {
  blocks: HomeBlock[];
  emptyTitle: string;
  emptyDescription: string;
}) {
  const [first, second, third] = takeHomeBlockSlots(blocks);

  return (
    <>
      <div className="zivo-piece-anchors-bandsec">
        {first ? (
          <PromoCard block={first} tone="light" />
        ) : (
          <HomeSectionEmpty title={emptyTitle} description={emptyDescription} />
        )}
        {second ? (
          <PromoCard block={second} tone="dark" />
        ) : (
          <HomeSectionEmpty title={emptyTitle} description={emptyDescription} />
        )}
      </div>
      {third ? (
        <ParallaxBanner
          imageUrl={third.imageUrl}
          title={third.title}
          subtitle={third.description}
          buttonText={third.buttonText}
          href={third.href}
        />
      ) : (
        <div className="zivo-start-chunk-strip-vacant">
          <HomeSectionEmpty title={emptyTitle} description={emptyDescription} />
        </div>
      )}
    </>
  );
}
