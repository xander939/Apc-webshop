export function SitePhoto({
  src,
  srcSmall,
  alt,
  className,
  sizes,
}: {
  src: string;
  srcSmall?: string;
  alt: string;
  className?: string;
  sizes: string;
}) {
  return (
    <img
      className={className}
      src={src}
      srcSet={srcSmall ? `${srcSmall} 640w, ${src} 1280w` : undefined}
      sizes={srcSmall ? sizes : undefined}
      alt={alt}
    />
  );
}
