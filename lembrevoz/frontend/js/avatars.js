/**
 * Bem Lembrado - Mascote Oficial (Elefante) & Sistema Modular de Avatares (Estilo Minimalista/Duolingo)
 * - Mascote Elefante: fixo do aplicativo (para celebrações e boas-vindas), não editável pelo usuário.
 * - Avatar do Usuário: bonequinho minimalista em camadas SVG com recorte circular perfeito.
 */

(function () {
  let _svgUidCounter = 0;

  const DEFAULT_AVATAR_CONFIG = {
    bgColor: "#bae6fd",
    skin: "#f6c9a5",
    eyeColor: "#1e293b",
    expression: "happy_open", // "happy_open" | "smile" | "calm" | "wink"
    hair: "short_wavy",
    hairColor: "#5c3a21",
    shirtStyle: "turtleneck", // "turtleneck" | "crew" | "vneck" | "collar"
    shirtColor: "#0284c7",
    glasses: "none", // "none" | "round" | "square" | "sunglasses"
    glassesColor: "#0284c7",
    earrings: "none", // "none" | "studs" | "hoops"
    facialHair: "none" // "none" | "mustache" | "goatee" | "beard"
  };

  function _shadeColor(hex, percent) {
    try {
      const clean = hex.replace("#", "");
      const num = parseInt(clean, 16);
      const r = Math.min(255, Math.max(0, ((num >> 16) & 0xff) + Math.round(2.55 * percent)));
      const g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + Math.round(2.55 * percent)));
      const b = Math.min(255, Math.max(0, (num & 0xff) + Math.round(2.55 * percent)));
      return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
    } catch (e) {
      return hex;
    }
  }

  /**
   * Mascote Oficial do Bem Lembrado: Elefantinho Minimalista ("Lembrinho")
   * Apenas tromba amigável (sem boca duplicada), sem pontos soltos.
   */
  function renderMascot(mood = "happy", size = 56) {
    const isHappy = mood === "happy";
    const eyes = isHappy
      ? `
        <path d="M36 45 Q40 40 44 45" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M56 45 Q60 40 64 45" fill="none" stroke="#0f172a" stroke-width="3.2" stroke-linecap="round"/>
      `
      : `
        <circle cx="40" cy="44" r="4.8" fill="#ffffff"/>
        <circle cx="60" cy="44" r="4.8" fill="#ffffff"/>
        <circle cx="40.5" cy="44.2" r="3" fill="#0f172a"/>
        <circle cx="60.5" cy="44.2" r="3" fill="#0f172a"/>
        <circle cx="41.7" cy="42.8" r="1.1" fill="#ffffff"/>
        <circle cx="61.7" cy="42.8" r="1.1" fill="#ffffff"/>
      `;

    return `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Mascote Elefante Bem Lembrado">
        <!-- Orelhas grandes e arredondadas -->
        <ellipse cx="22" cy="48" rx="16" ry="21" fill="#0284c7"/>
        <ellipse cx="78" cy="48" rx="16" ry="21" fill="#0284c7"/>
        <ellipse cx="23" cy="49" rx="9.5" ry="13.5" fill="#bae6fd"/>
        <ellipse cx="77" cy="49" rx="9.5" ry="13.5" fill="#bae6fd"/>

        <!-- Corpinho arredondado -->
        <path d="M27 88 C27 68 73 68 73 88 C73 94 27 94 27 88 Z" fill="#0ea5e9"/>
        <ellipse cx="50" cy="84" rx="12" ry="7" fill="#bae6fd" opacity="0.55"/>

        <!-- Cabeça principal -->
        <circle cx="50" cy="47" r="26" fill="#38bdf8"/>
        <!-- Topinho suave da cabeça -->
        <path d="M45 21 Q50 15 54 22" fill="none" stroke="#0284c7" stroke-width="3" stroke-linecap="round"/>

        <!-- Bochechas coradas suaves -->
        <ellipse cx="33" cy="52" rx="4.5" ry="2.8" fill="#fda4af" opacity="0.75"/>
        <ellipse cx="67" cy="52" rx="4.5" ry="2.8" fill="#fda4af" opacity="0.75"/>

        <!-- Olhos -->
        ${eyes}

        <!-- Somente a tromba curvada para cima (limpa e amigável) -->
        <path d="M46 51 C46 67, 58 70, 66 60 C69 56, 65 51, 61 55" fill="none" stroke="#0ea5e9" stroke-width="9" stroke-linecap="round"/>
        <path d="M46 51 C46 67, 58 70, 66 60 C69 56, 65 51, 61 55" fill="none" stroke="#7dd3fc" stroke-width="4.5" stroke-linecap="round" opacity="0.6"/>
      </svg>
    `.trim();
  }

  function _getHairLayers(hair, hairColor) {
    const darkHair = _shadeColor(hairColor, -12);
    let back = "";
    let front = "";

    switch (hair) {
      case "long_straight":
        back = `
          <path d="M22 42 C22 18 78 18 78 42 L80 98 L20 98 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M25 40 C24 14 76 14 75 40 C66 29 53 26 42 29 C34 31 28 36 25 40 Z" fill="${hairColor}"/>
        `;
        break;

      case "long_wavy":
        back = `
          <path d="M21 44 C18 16 82 16 79 44 C83 62 77 78 81 98 L19 98 C23 78 17 62 21 44 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M24 40 C24 13 76 13 76 40 C66 32 54 27 50 25 C46 27 34 32 24 40 Z" fill="${hairColor}"/>
        `;
        break;

      case "bob":
        back = `
          <path d="M22 40 C22 15 78 15 78 40 L78 72 C78 78 22 78 22 72 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M24 39 C25 14 75 14 76 39 C67 28 53 25 40 27 C32 29 27 34 24 39 Z" fill="${hairColor}"/>
        `;
        break;

      case "bob_bangs":
        back = `
          <path d="M22 40 C22 16 78 16 78 40 L77 70 C77 75 23 75 23 70 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M24 38 C24 14 76 14 76 38 C76 34 69 34 65 34 L35 34 C31 34 24 34 24 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "bun":
        back = `
          <circle cx="50" cy="14" r="12" fill="${darkHair}"/>
          <path d="M26 38 C26 16 74 16 74 38 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M26 38 C28 17 72 17 74 38 C64 28 36 28 26 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "double_bun":
        back = `
          <circle cx="29" cy="19" r="10.5" fill="${darkHair}"/>
          <circle cx="71" cy="19" r="10.5" fill="${darkHair}"/>
        `;
        front = `
          <path d="M26 38 C28 16 72 16 74 38 C64 28 54 27 50 25 C46 27 36 28 26 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "ponytail":
        back = `
          <path d="M68 25 C85 26 89 52 80 74 C74 64 72 50 70 40 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M26 39 C26 15 74 15 74 39 C64 28 36 28 26 39 Z" fill="${hairColor}"/>
        `;
        break;

      case "curly":
        back = `
          <circle cx="24" cy="36" r="11" fill="${darkHair}"/>
          <circle cx="76" cy="36" r="11" fill="${darkHair}"/>
          <circle cx="22" cy="52" r="10" fill="${darkHair}"/>
          <circle cx="78" cy="52" r="10" fill="${darkHair}"/>
          <circle cx="25" cy="66" r="9" fill="${darkHair}"/>
          <circle cx="75" cy="66" r="9" fill="${darkHair}"/>
        `;
        front = `
          <circle cx="32" cy="23" r="10.5" fill="${hairColor}"/>
          <circle cx="50" cy="19" r="12" fill="${hairColor}"/>
          <circle cx="68" cy="23" r="10.5" fill="${hairColor}"/>
          <circle cx="41" cy="26" r="8" fill="${hairColor}"/>
          <circle cx="59" cy="26" r="8" fill="${hairColor}"/>
        `;
        break;

      case "short_spiky":
        front = `
          <path d="M26 38 L27 25 L36 16 L45 21 L54 13 L63 20 L72 18 L74 38 C66 29 34 29 26 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "buzz":
        front = `
          <path d="M28 37 C28 19 72 19 72 37 C66 28 34 28 28 37 Z" fill="${hairColor}" opacity="0.9"/>
        `;
        break;

      case "bald":
        front = `
          <ellipse cx="42" cy="29" rx="6" ry="2.2" fill="#ffffff" opacity="0.45" transform="rotate(-14 42 29)"/>
        `;
        break;

      case "short_wavy":
      default:
        // Clássico estiloso estilo Duolingo (cheio em cima e sem falha na testa)
        front = `
          <path d="M26 39 C25 22 36 14 51 15 C64 15 75 23 74 39 C68 32 58 29 50 31 C41 29 32 32 26 39 Z" fill="${hairColor}"/>
          <path d="M32 22 C38 12 58 12 65 21" fill="none" stroke="${darkHair}" stroke-width="2" stroke-linecap="round" opacity="0.3"/>
        `;
        break;
    }

    return { back, front };
  }

  function _getShirtLayer(shirtStyle, shirtColor) {
    const accent = _shadeColor(shirtColor, -14);
    const collarLight = "#ffffff";
    const baseTorso = `<path d="M12 104 C13 76 30 72 50 72 C70 72 87 76 88 104 Z" fill="${shirtColor}"/>`;

    if (shirtStyle === "turtleneck") {
      return `
        ${baseTorso}
        <rect x="40" y="65" width="20" height="11" rx="3" fill="${accent}"/>
      `;
    }
    if (shirtStyle === "vneck") {
      return `
        ${baseTorso}
        <path d="M39 72 L50 85 L61 72 Z" fill="${accent}" opacity="0.5"/>
      `;
    }
    if (shirtStyle === "collar") {
      return `
        ${baseTorso}
        <polygon points="39,72 50,82 43,84" fill="${collarLight}" opacity="0.9"/>
        <polygon points="61,72 50,82 57,84" fill="${collarLight}" opacity="0.9"/>
      `;
    }
    return baseTorso;
  }

  function _getFaceFeatures(expression, eyeColor, skinColor) {
    const noseColor = _shadeColor(skinColor, -15);
    const nose = `<ellipse cx="50" cy="50" rx="2.5" ry="3.2" fill="${noseColor}"/>`;

    let eyes = "";
    if (expression === "wink") {
      eyes = `
        <ellipse cx="40" cy="43" rx="6.2" ry="6.8" fill="#ffffff"/>
        <circle cx="41" cy="43.5" r="3.6" fill="${eyeColor}"/>
        <circle cx="42.2" cy="42" r="1.2" fill="#ffffff"/>
        <path d="M54 44 Q60 39 66 44" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>
      `;
    } else {
      eyes = `
        <ellipse cx="40" cy="43" rx="6.2" ry="6.8" fill="#ffffff"/>
        <ellipse cx="60" cy="43" rx="6.2" ry="6.8" fill="#ffffff"/>
        <circle cx="41" cy="43.5" r="3.6" fill="${eyeColor}"/>
        <circle cx="61" cy="43.5" r="3.6" fill="${eyeColor}"/>
        <circle cx="42.2" cy="42" r="1.2" fill="#ffffff"/>
        <circle cx="62.2" cy="42" r="1.2" fill="#ffffff"/>
      `;
    }

    let mouth = "";
    if (expression === "happy_open") {
      mouth = `
        <path d="M41 55 Q50 65 59 55 Z" fill="#991b1b"/>
        <path d="M43 55 Q50 58 57 55 Z" fill="#ffffff"/>
        <ellipse cx="50" cy="60.5" rx="4" ry="1.8" fill="#fb7185"/>
      `;
    } else if (expression === "calm") {
      mouth = `<path d="M44 57 Q50 60 56 57" fill="none" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round"/>`;
    } else {
      mouth = `<path d="M42 56 Q50 63 58 56" fill="none" stroke="#1e293b" stroke-width="2.6" stroke-linecap="round"/>`;
    }

    return `${eyes}${nose}${mouth}`;
  }

  function _getAccessories(glasses, glassesColor, earrings, facialHair, hairColor) {
    let out = "";

    // Barba / Bigode (atrás dos óculos)
    if (facialHair === "mustache") {
      out += `<path d="M40 54.5 Q45 50.5 50 53 Q55 50.5 60 54.5" fill="none" stroke="${hairColor}" stroke-width="3.8" stroke-linecap="round"/>`;
    } else if (facialHair === "goatee") {
      out += `<path d="M44 62 Q50 67 56 62 L54 66 Q50 68 46 66 Z" fill="${hairColor}"/>`;
    } else if (facialHair === "beard") {
      out += `<path d="M29 51 C29 66 39 70 50 70 C61 70 71 66 71 51 C66 56 60 58 50 58 C40 58 34 56 29 51 Z" fill="${hairColor}" opacity="0.92"/>`;
    }

    // Brincos
    if (earrings === "studs") {
      out += `<circle cx="25.5" cy="50" r="2" fill="#facc15"/><circle cx="74.5" cy="50" r="2" fill="#facc15"/>`;
    } else if (earrings === "hoops") {
      out += `
        <circle cx="25.5" cy="52" r="3.4" fill="none" stroke="#facc15" stroke-width="1.8"/>
        <circle cx="74.5" cy="52" r="3.4" fill="none" stroke="#facc15" stroke-width="1.8"/>
      `;
    }

    // Óculos (estilo colorido Duolingo!)
    if (glasses === "round") {
      out += `
        <circle cx="40" cy="43" r="8.2" fill="none" stroke="${glassesColor}" stroke-width="2.6"/>
        <circle cx="60" cy="43" r="8.2" fill="none" stroke="${glassesColor}" stroke-width="2.6"/>
        <path d="M48.2 43 Q50 41.5 51.8 43" fill="none" stroke="${glassesColor}" stroke-width="2.6"/>
      `;
    } else if (glasses === "square") {
      out += `
        <rect x="31.5" y="36" width="16.5" height="13.5" rx="4" fill="none" stroke="${glassesColor}" stroke-width="2.6"/>
        <rect x="52" y="36" width="16.5" height="13.5" rx="4" fill="none" stroke="${glassesColor}" stroke-width="2.6"/>
        <line x1="48" y1="42" x2="52" y2="42" stroke="${glassesColor}" stroke-width="2.6"/>
      `;
    } else if (glasses === "sunglasses") {
      out += `
        <rect x="31.5" y="36" width="16.5" height="13.5" rx="4" fill="#0f172a" stroke="${glassesColor}" stroke-width="2.2" opacity="0.9"/>
        <rect x="52" y="36" width="16.5" height="13.5" rx="4" fill="#0f172a" stroke="${glassesColor}" stroke-width="2.2" opacity="0.9"/>
        <line x1="48" y1="41.5" x2="52" y2="41.5" stroke="${glassesColor}" stroke-width="2.4"/>
      `;
    }

    return out;
  }

  function renderPersonAvatar(config, moodOverride = null, size = 48) {
    const cfg = { ...DEFAULT_AVATAR_CONFIG, ...(config || {}) };
    const uid = ++_svgUidCounter;
    const clipId = `bl-av-clip-${uid}`;
    const neckShadow = _shadeColor(cfg.skin, -10);
    const hairLayers = _getHairLayers(cfg.hair, cfg.hairColor);
    const expr = moodOverride === "happy" ? "happy_open" : cfg.expression;

    return `
      <svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Avatar do Usuário">
        <defs>
          <clipPath id="${clipId}">
            <circle cx="50" cy="50" r="49"/>
          </clipPath>
        </defs>
        <circle cx="50" cy="50" r="49" fill="${cfg.bgColor}"/>
        <g clip-path="url(#${clipId})">
          <!-- Cabelo traseiro (compridos, médios, coques) -->
          ${hairLayers.back}
          <!-- Pescoço e tronco preenchendo até a borda inferior do círculo -->
          <rect x="42" y="61" width="16" height="16" rx="4" fill="${neckShadow}"/>
          ${_getShirtLayer(cfg.shirtStyle, cfg.shirtColor)}
          <!-- Orelhas -->
          <circle cx="28" cy="47" r="5" fill="${cfg.skin}"/>
          <circle cx="72" cy="47" r="5" fill="${cfg.skin}"/>
          <!-- Cabeça estilo geométrico arredondado -->
          <rect x="29" y="25" width="42" height="41" rx="17" fill="${cfg.skin}"/>
          <!-- Expressão facial -->
          ${_getFaceFeatures(expr, cfg.eyeColor, cfg.skin)}
          <!-- Cabelo frontal (encaixado sem falha na testa) -->
          ${hairLayers.front}
          <!-- Barba, brincos e óculos -->
          ${_getAccessories(cfg.glasses, cfg.glassesColor, cfg.earrings, cfg.facialHair, cfg.hairColor)}
        </g>
      </svg>
    `.trim();
  }

  window.BemLembradoAvatars = {
    getDefaultConfig() {
      return { ...DEFAULT_AVATAR_CONFIG };
    },
    renderSvg(config, moodOverride = null, size = 48) {
      return renderPersonAvatar(config, moodOverride, size);
    },
    renderMascot(mood = "happy", size = 56) {
      return renderMascot(mood, size);
    }
  };
})();
