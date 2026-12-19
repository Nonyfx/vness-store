const PLACEHOLDER_NUMBER = "2348000000000";

export function whatsappNumber(site) {
  const digits = String(site?.whatsapp || "").replace(/\D/g, "");
  return digits && digits !== PLACEHOLDER_NUMBER ? digits : "";
}

export function whatsappLink(site, text) {
  const number = whatsappNumber(site);
  if (!number) return "";
  return `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
