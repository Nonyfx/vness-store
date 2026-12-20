import CrestFx from "./CrestFx";

export default function BrandLogo({ variant = "full", className = "", alt = "VNESS", fx = false, shine = true }) {
  const src = "/brand/vness-logo.png";
  return (
    <span className={`brand-logo brand-${variant}${className ? ` ${className}` : ""}`} style={{ "--brand-mask": shine ? `url(${src})` : undefined }}>
      <img src={src} alt={alt} />
      {shine ? <span className="brand-shine" aria-hidden="true" /> : null}
      {fx ? <CrestFx /> : null}
    </span>
  );
}
