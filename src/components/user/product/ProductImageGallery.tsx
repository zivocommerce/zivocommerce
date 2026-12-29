"use client";

import { useEffect, useState } from "react";
import NextImage from "next/image";
import { useTranslations } from "next-intl";

interface ProductImageGalleryProps {
  images: string[];
  productName: string;
  price?: number;
  salePrice?: number;
}

export default function ProductImageGallery({
  images,
  productName,
  price,
  salePrice,
}: ProductImageGalleryProps) {
  const [selectedImage, setSelectedImage] = useState(0);
  const t = useTranslations("frontend");
  const discountAmount =
    price && salePrice && salePrice < price ? Math.round(price - salePrice) : 0;
  const currentImage = images[selectedImage] || images[0];

  // Reset thumbnail when the image set actually changes (not on every parent render)
  const imagesKey = images.join("|");
  useEffect(() => {
    setSelectedImage(0);
  }, [imagesKey]);

  return (
    <div className="zivo-shelf-photos">
      <div className="zivo-shelf-primaryzone-photo">
        {discountAmount > 0 && (
          <div className="zivo-markdown-chipmark">
            {t("shelfitem.markdownChip", { amount: discountAmount })}
          </div>
        )}
        <NextImage
          src={currentImage}
          alt={productName}
          fill
          sizes="(max-width: 768px) 100vw, 50vw"
          style={{ objectFit: "contain" }}
          priority
        />
      </div>
      {images.length > 1 && (
        <div className="zivo-shelf-minipics">
          {images.map((image, index) => (
            <div
              key={index}
              className={`zivo-shelf-minipic ${selectedImage === index ? "zivo-lit" : ""}`}
              onClick={() => setSelectedImage(index)}
            >
              <NextImage
                src={image}
                alt={`${productName} ${index + 1}`}
                width={96}
                height={96}
                style={{ objectFit: "cover" }}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
