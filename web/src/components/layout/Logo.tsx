import mark from "@/assets/media/devcat-mark.webp";

/** Emblema: el gato de DevCat-HGS, con fondo transparente. */
export function LogoMark({ className = "size-10" }: { className?: string }) {
  return (
    <img
      src={mark}
      alt=""
      width={192}
      height={192}
      className={`${className} shrink-0 object-contain`}
      aria-hidden="true"
    />
  );
}

/** Logotipo: emblema + "DevCat-HGS" en la misma tipografía ancha y pesada del logo; "HGS" en azul eléctrico. */
export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-3">
      <LogoMark className={`transition-[width,height] duration-150 ${compact ? "size-10" : "size-12"}`} />
      <span
        className={`font-display origin-left whitespace-nowrap pt-2 text-[1.7rem] font-bold leading-none tracking-tight transition-transform duration-150 ${
          compact ? "scale-[0.86]" : "scale-100"
        }`}
      >
        <span className="text-text">DevCat-</span>
        <span className="text-[#1f7aff]">HGS</span>
      </span>
    </span>
  );
}
