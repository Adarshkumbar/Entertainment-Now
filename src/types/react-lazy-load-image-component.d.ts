declare module "react-lazy-load-image-component" {
  import type { ComponentType, CSSProperties } from "react";

  export interface LazyLoadImageProps {
    src?: string;
    alt?: string;
    className?: string;
    effect?: string;
    style?: CSSProperties;
  }

  export const LazyLoadImage: ComponentType<LazyLoadImageProps>;
}
