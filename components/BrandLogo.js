import CrestFx from "./CrestFx";

export default function BrandLogo({ variant = "full", className = "", alt = "VNESS", fx = false }) {
  const src = "/brand/vness-logo.png";
  return (
    <span className={`brand-logo brand-${variant}${className ? ` ${className}` : ""}`} style={{ "--brand-mask": `url(${src})` }}>
      <img src={src} alt={alt} />
      <span className="brand-shine" aria-hidden="true" />
      {fx ? <CrestFx /> : null}
    </span>
  );
}
