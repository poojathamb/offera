import Link from "next/link";

const COBALT = "#2454C5";

function PriceTagSymbol({ className = "" }) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      focusable="false"
    >
      <path
        d="M8 4.5h17.6L43.5 22.4 21.9 44 4 26.1V8.5a4 4 0 0 1 4-4Z M12 9.5a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5Z"
        fill={COBALT}
        fillRule="evenodd"
        clipRule="evenodd"
      />
    </svg>
  );
}

export function OfferALogo({ light = false, small = false, className = "" }) {
  return (
    <Link href="/" aria-label="OfferA home" className={`inline-flex shrink-0 items-center ${className}`}>
      <PriceTagSymbol className={small ? "h-8 w-8" : "h-10 w-10 sm:hidden"} />
      {!small && (
        <svg
          role="img"
          aria-label="OfferA"
          className="hidden h-10 w-auto sm:block"
          viewBox="0 0 150 48"
          xmlns="http://www.w3.org/2000/svg"
          focusable="false"
        >
          <title>OfferA</title>
          <path
            d="M8 4.5h17.6L43.5 22.4 21.9 44 4 26.1V8.5a4 4 0 0 1 4-4Z M12 9.5a2.75 2.75 0 1 0 0 5.5 2.75 2.75 0 0 0 0-5.5Z"
            fill={COBALT}
            fillRule="evenodd"
            clipRule="evenodd"
          />
          <text
            x="55"
            y="34"
            fontFamily="'Space Grotesk', 'Avenir Next', 'Century Gothic', sans-serif"
            fontSize="26"
            fontWeight="600"
            letterSpacing="-1.2"
            fill={light ? "#FFFFFF" : "#171717"}
          >
            Offer<tspan fill={COBALT}>A</tspan>
          </text>
        </svg>
      )}
    </Link>
  );
}

export default OfferALogo;
