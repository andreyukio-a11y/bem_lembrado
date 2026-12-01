/**
 * Bem Lembrado - Sistema de Mascote (Elefante) e Avatares Minimalistas (SVG estilo Flat/Duolingo)
 * Leve, vetorial, nítido em qualquer resolução e totalmente personalizável.
 */

(function () {
  const DEFAULT_AVATAR_CONFIG = {
    type: "elephant", // "elephant" | "person"
    bgColor: "#0284c7",
    skin: "#f4c8a6",
    hair: "short",
    hairColor: "#cbd5e1",
    accessory: "none" // "none" | "glasses_round" | "glasses_square" | "mustache"
  };

  function _elephantSvg(cfg, mood, size) {
    const bg = cfg.bgColor || "#0284c7";
    const acc = cfg.accessory || "none";
    const isHappy = mood === "happy";

    // Paleta harmoniosa do elefantinho minimalista
    const earOuter = "#60a5fa";
    const earInner = "#bfdbfe";
    const bodyCol = "#93c5fd";
    const trunkCol = "#60a5fa";

    let eyesHtml = `
      <circle cx="32" cy="39" r="3.4" fill="#0f172a"/>
      <circle cx="48" cy="39" r="3.4" fill="#0f172a"/>
      <circle cx="33.1" cy="37.8" r="1.2" fill="#ffffff"/>
      <circle cx="49.1" cy="37.8" r="1.2" fill="#ffffff"/>
    `;
    if (isHappy) {
      eyesHtml = `
        <path d="M28.5 39.5 Q32 35.5 35.5 39.5" fill="none" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M44.5 39.5 Q48 35.5 51.5 39.5" fill="none" stroke="#0f172a" stroke-width="2.6" stroke-linecap="round"/>
      `;
    }

    let accHtml = "";
    if (acc === "glasses_round") {
      accHtml = `
        <circle cx="32" cy="39" r="6.2" fill="none" stroke="#0f172a" stroke-width="2.1"/>
        <circle cx="48" cy="39" r="6.2" fill="none" stroke="#0f172a" stroke-width="2.1"/>
        <line x1="38.2" y1="39" x2="41.8" y2="39" stroke="#0f172a" stroke-width="2.1"/>
      `;
    } else if (acc === "glasses_square") {
      accHtml = `
        <rect x="25.5" y="34" width="12.5" height="9.5" rx="2.5" fill="none" stroke="#0f172a" stroke-width="2.1"/>
        <rect x="42" y="34" width="12.5" height="9.5" rx="2.5" fill="none" stroke="#0f172a" stroke-width="2.1"/>
        <line x1="38" y1="38.5" x2="42" y2="38.5" stroke="#0f172a" stroke-width="2.1"/>
      `;
    }

    const sparkleHtml = isHappy
      ? `<circle cx="62" cy="18" r="2.6" fill="#fde047"/><circle cx="17" cy="21" r="2" fill="#fde047"/>`
      : "";

    return `
      <svg viewBox="0 0 80 80" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Mascote Elefante Bem Lembrado">
        <circle cx="40" cy="40" r="39" fill="${bg}"/>
        <!-- Orelhas grandes arredondadas -->
        <ellipse cx="18" cy="41" rx="11" ry="15" fill="${earOuter}"/>
        <ellipse cx="62" cy="41" rx="11" ry="15" fill="${earOuter}"/>
        <ellipse cx="19" cy="42" rx="6.5" ry="9.5" fill="${earInner}"/>
        <ellipse cx="61" cy="42" rx="6.5" ry="9.5" fill="${earInner}"/>
        <!-- Corpo / Ombros -->
        <path d="M22 72 C22 57 58 57 58 72 Z" fill="${earOuter}"/>
        <!-- Cabeça redonda -->
        <circle cx="40" cy="41" r="20" fill="${bodyCol}"/>
        <!-- Bochechas suaves -->
        <ellipse cx="27" cy="45" rx="3.5" ry="2.2" fill="#fda4af" opacity="0.65"/>
        <ellipse cx="53" cy="45" rx="3.5" ry="2.2" fill="#fda4af" opacity="0.65"/>
        <!-- Olhos -->
        ${eyesHtml}
        <!-- Tromba amigável curvada para cima (lembrando boa memória) -->
        <path d="M36 45 C36 56, 44 58, 50 52 C52.5 49.5, 50.5 45.5, 47.5 47.5" fill="none" stroke="${trunkCol}" stroke-width="6.5" stroke-linecap="round"/>
        <!-- Sorriso discreto -->
        <path d="M35 50 Q38 53 41 51" fill="none" stroke="#0f172a" stroke-width="1.8" stroke-linecap="round"/>
        ${accHtml}
        ${sparkleHtml}
      </svg>
    `.trim();
  }

  function _personSvg(cfg, mood, size) {
    const bg = cfg.bgColor || "#0284c7";
    const skin = cfg.skin || "#f4c8a6";
    const hair = cfg.hair || "short";
    const hairColor = cfg.hairColor || "#cbd5e1";
    const acc = cfg.accessory || "none";
    const isHappy = mood === "happy";

    let hairBack = "";
    let hairFront = "";
    if (hair === "short") {
      hairFront = `<path d="M23 36 C23 20 57 20 57 36 C53 29 45 27 40 27 C34 27 27 29 23 36 Z" fill="${hairColor}"/>`;
    } else if (hair === "bob") {
      hairBack = `<rect x="20" y="24" width="40" height="32" rx="16" fill="${hairColor}"/>`;
      hairFront = `<path d="M22 36 C24 21 56 21 58 36 C51 28 29 28 22 36 Z" fill="${hairColor}"/>`;
    } else if (hair === "bun") {
      hairBack = `<circle cx="40" cy="16" r="9" fill="${hairColor}"/><path d="M22 36 C22 21 58 21 58 36 Z" fill="${hairColor}"/>`;
      hairFront = `<path d="M23 35 C28 26 52 26 57 35 C50 28 30 28 23 35 Z" fill="${hairColor}"/>`;
    } else if (hair === "curly") {
      hairBack = `
        <circle cx="24" cy="28" r="8" fill="${hairColor}"/>
        <circle cx="56" cy="28" r="8" fill="${hairColor}"/>
        <circle cx="32" cy="20" r="9" fill="${hairColor}"/>
        <circle cx="48" cy="20" r="9" fill="${hairColor}"/>
        <circle cx="40" cy="18" r="9" fill="${hairColor}"/>
      `;
    }

    const eyes = isHappy
      ? `<path d="M30 40 Q33 36.5 36 40" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>
         <path d="M44 40 Q47 36.5 50 40" fill="none" stroke="#0f172a" stroke-width="2.4" stroke-linecap="round"/>`
      : `<circle cx="33" cy="40" r="2.8" fill="#0f172a"/>
         <circle cx="47" cy="40" r="2.8" fill="#0f172a"/>`;

    const mouth = isHappy
      ? `<path d="M33 49 Q40 56 47 49 Z" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`
      : `<path d="M34 50 Q40 54.5 46 50" fill="none" stroke="#0f172a" stroke-width="2.2" stroke-linecap="round"/>`;

    let accHtml = "";
    if (acc === "glasses_round") {
      accHtml = `
        <circle cx="33" cy="40" r="5.6" fill="none" stroke="#0f172a" stroke-width="2"/>
        <circle cx="47" cy="40" r="5.6" fill="none" stroke="#0f172a" stroke-width="2"/>
        <line x1="38.6" y1="40" x2="41.4" y2="40" stroke="#0f172a" stroke-width="2"/>
      `;
    } else if (acc === "glasses_square") {
      accHtml = `
        <rect x="27" y="35.5" width="11.5" height="9" rx="2.2" fill="none" stroke="#0f172a" stroke-width="2"/>
        <rect x="41.5" y="35.5" width="11.5" height="9" rx="2.2" fill="none" stroke="#0f172a" stroke-width="2"/>
        <line x1="38.5" y1="39.5" x2="41.5" y2="39.5" stroke="#0f172a" stroke-width="2"/>
      `;
    } else if (acc === "mustache") {
      accHtml = `<path d="M32 47.5 Q36 44 40 46.5 Q44 44 48 47.5" fill="none" stroke="${hairColor}" stroke-width="3.2" stroke-linecap="round"/>`;
    }

    return `
      <svg viewBox="0 0 80 80" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Avatar do Usuário">
        <circle cx="40" cy="40" r="39" fill="${bg}"/>
        <!-- Camiseta / Ombros -->
        <path d="M18 75 C18 57 62 57 62 75 Z" fill="#ffffff" opacity="0.92"/>
        ${hairBack}
        <!-- Orelhas -->
        <circle cx="22" cy="42" r="4.2" fill="${skin}"/>
        <circle cx="58" cy="42" r="4.2" fill="${skin}"/>
        <!-- Rosto -->
        <rect x="23" y="23" width="34" height="35" rx="16.5" fill="${skin}"/>
        ${hairFront}
        ${eyes}
        ${accHtml}
        ${mouth}
      </svg>
    `.trim();
  }

  window.BemLembradoAvatars = {
    getDefaultConfig() {
      return { ...DEFAULT_AVATAR_CONFIG };
    },
    renderSvg(config, mood = "neutral", size = 48) {
      const cfg = { ...DEFAULT_AVATAR_CONFIG, ...(config || {}) };
      if (cfg.type === "person") {
        return _personSvg(cfg, mood, size);
      }
      return _elephantSvg(cfg, mood, size);
    }
  };
})();
