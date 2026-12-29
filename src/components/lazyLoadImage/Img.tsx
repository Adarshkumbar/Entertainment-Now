import { LazyLoadImage } from "react-lazy-load-image-component"; //using this library
import "react-lazy-load-image-component/src/effects/blur.css"; //this css present in above library

type ImgProps = {
  src?: string;
  className?: string;
  alt?: string;
};

const Img = ({ src, className, alt = "" }: ImgProps) => {
  return (
    <LazyLoadImage
      className={className || ""}
      alt={alt}
      effect="blur"
      src={src}
    />
  );
};

export default Img;
