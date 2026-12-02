/**
 * Bem Lembrado - Mascote Oficial (Elefante) & Sistema Modular de Avatares (Estilo Minimalista/Duolingo)
 * - Mascote Elefante: fixo do aplicativo (para celebrações e boas-vindas), não editável pelo usuário.
 * - Avatar do Usuário: bonequinho minimalista em camadas SVG, com opção circular ou recorte focado para miniaturas.
 */

(function () {
  let _svgUidCounter = 0;

  const DEFAULT_AVATAR_CONFIG = {
    bgColor: "#bae6fd",
    skin: "#f6c9a5",
    eyeColor: "#1e293b",
    expression: "smile_right", // "smile_right" | "smile_left" | "cheeky_grin" | "happy_open" | "lidded_smile" | "lidded_calm" | "wink_smile" | "smirk" | "joy_closed"
    hair: "short_wavy",
    hairColor: "#5c3a21",
    shirtStyle: "turtleneck", // "turtleneck" | "crew" | "vneck" | "collar"
    shirtColor: "#0284c7",
    glasses: "none", // "none" | "round" | "square" | "sunglasses"
    glassesColor: "#0284c7",
    earrings: "none", // "none" | "studs" | "hoops"
    facialHair: "none", // "none" | "mustache" | "goatee" | "beard"
    faceDetails: "none" // "none" | "lines_soft" | "lines_mature" | "freckles"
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
   * Calcula um tom mais escuro e levemente quente derivado da pele do avatar
   * (para sorrisos, pálpebras e traços fechados — evitando preto pesado).
   */
  function _skinToneStroke(skinHex, depth = 1) {
    try {
      const clean = skinHex.replace("#", "");
      const num = parseInt(clean, 16);
      const r = (num >> 16) & 0xff;
      const g = (num >> 8) & 0xff;
      const b = num & 0xff;
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      // Peles mais claras escurecem em tom rosado/terracota; peles escuras escurecem sem perder contraste
      const factorR = (lum < 0.35 ? 0.55 : 0.72) ** depth;
      const factorG = (lum < 0.35 ? 0.48 : 0.58) ** depth;
      const factorB = (lum < 0.35 ? 0.45 : 0.53) ** depth;
      const nr = Math.min(255, Math.max(18, Math.round(r * factorR)));
      const ng = Math.min(255, Math.max(12, Math.round(g * factorG)));
      const nb = Math.min(255, Math.max(10, Math.round(b * factorB)));
      return `#${((1 << 24) + (nr << 16) + (ng << 8) + nb).toString(16).slice(1)}`;
    } catch (e) {
      return "#a86b51";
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

  /**
   * Camadas de cabelo sempre ajustadas aos limites da cabeça (x: 29..71, y: 25..66)
   * para evitar mechas soltas ou flutuando nas laterais.
   */
  function _getHairLayers(hair, hairColor) {
    const darkHair = _shadeColor(hairColor, -14);
    let back = "";
    let front = "";

    switch (hair) {
      case "long_straight":
        back = `
          <path d="M27 38 C27 17 73 17 73 38 L74 96 L26 96 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 40 C27 16 73 16 72 40 C64 29 53 26 42 29 C35 31 30 35 28 40 Z" fill="${hairColor}"/>
        `;
        break;

      case "long_wavy":
        back = `
          <path d="M27 39 C26 17 74 17 73 39 C75 53 72 68 74 96 L26 96 C28 68 25 53 27 39 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 40 C28 15 72 15 72 40 C63 31 54 27 50 25 C46 27 37 31 28 40 Z" fill="${hairColor}"/>
        `;
        break;

      case "bob":
        back = `
          <path d="M27 38 C27 17 73 17 73 38 L73 67 C73 72 65 74 60 72 L40 72 C35 74 27 72 27 67 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 39 C28 16 72 16 72 39 C64 29 53 26 41 28 C34 29 30 34 28 39 Z" fill="${hairColor}"/>
        `;
        break;

      case "bob_bangs":
        back = `
          <path d="M27 38 C27 17 73 17 73 38 L73 66 C73 71 64 73 59 71 L41 71 C36 73 27 71 27 66 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 38 C28 15 72 15 72 38 C70 33 65 32 61 32 L39 32 C35 32 30 33 28 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "side_sweep":
        back = `
          <path d="M27 40 C27 17 73 17 73 40 L73 76 C73 80 65 81 59 78 L41 78 C35 81 27 80 27 76 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 40 C28 15 72 15 72 40 C68 31 61 28 53 28 C41 28 33 34 28 40 Z" fill="${hairColor}"/>
        `;
        break;

      case "bun":
        back = `
          <circle cx="50" cy="14" r="10.5" fill="${darkHair}"/>
          <path d="M28 38 C28 18 72 18 72 38 Z" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 38 C29 18 71 18 72 38 C63 29 37 29 28 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "double_bun":
        back = `
          <circle cx="33" cy="20" r="8.8" fill="${darkHair}"/>
          <circle cx="67" cy="20" r="8.8" fill="${darkHair}"/>
        `;
        front = `
          <path d="M28 38 C29 18 71 18 72 38 C63 28 53 27 50 25 C47 27 37 28 28 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "ponytail":
        back = `
          <path d="M64 25 C75 26 78 48 72 68 C67 62 67 48 66 38 Z" fill="${darkHair}"/>
          <circle cx="67" cy="27" r="2.4" fill="${_shadeColor(hairColor, -24)}"/>
        `;
        front = `
          <path d="M28 39 C28 16 72 16 72 39 C63 29 37 29 28 39 Z" fill="${hairColor}"/>
        `;
        break;

      case "curly":
        back = `
          <path d="M27 41 C26 28 32 19 50 18 C68 19 74 28 73 41 C74 51 71 61 68 65 L32 65 C29 61 26 51 27 41 Z" fill="${darkHair}"/>
          <circle cx="30" cy="36" r="6" fill="${darkHair}"/>
          <circle cx="70" cy="36" r="6" fill="${darkHair}"/>
          <circle cx="29" cy="49" r="5.5" fill="${darkHair}"/>
          <circle cx="71" cy="49" r="5.5" fill="${darkHair}"/>
        `;
        front = `
          <circle cx="35" cy="24" r="8.2" fill="${hairColor}"/>
          <circle cx="50" cy="19.5" r="10.2" fill="${hairColor}"/>
          <circle cx="65" cy="24" r="8.2" fill="${hairColor}"/>
          <circle cx="42" cy="26" r="6.8" fill="${hairColor}"/>
          <circle cx="58" cy="26" r="6.8" fill="${hairColor}"/>
        `;
        break;

      case "curly_long":
        back = `
          <path d="M26 40 C26 24 33 17 50 17 C67 17 74 24 74 40 C76 55 73 76 74 96 L26 96 C27 76 24 55 26 40 Z" fill="${darkHair}"/>
          <circle cx="29" cy="37" r="6" fill="${darkHair}"/>
          <circle cx="71" cy="37" r="6" fill="${darkHair}"/>
          <circle cx="28" cy="54" r="6" fill="${darkHair}"/>
          <circle cx="72" cy="54" r="6" fill="${darkHair}"/>
        `;
        front = `
          <circle cx="35" cy="23.5" r="8.2" fill="${hairColor}"/>
          <circle cx="50" cy="19.5" r="10" fill="${hairColor}"/>
          <circle cx="65" cy="23.5" r="8.2" fill="${hairColor}"/>
          <circle cx="42" cy="26" r="6.6" fill="${hairColor}"/>
          <circle cx="58" cy="26" r="6.6" fill="${hairColor}"/>
        `;
        break;

      case "short_spiky":
        front = `
          <path d="M28 38 L29 26 L38 17 L46 21 L54 14 L63 20 L71 20 L72 38 C64 29 36 29 28 38 Z" fill="${hairColor}"/>
        `;
        break;

      case "buzz":
        front = `
          <path d="M29 37 C29 20 71 20 71 37 C65 29 35 29 29 37 Z" fill="${hairColor}" opacity="0.92"/>
        `;
        break;

      case "bald":
        front = `
          <ellipse cx="42" cy="29" rx="5.5" ry="2" fill="#ffffff" opacity="0.45" transform="rotate(-14 42 29)"/>
        `;
        break;

      case "short_wavy":
      default:
        front = `
          <path d="M28 39 C27 21 37 15 51 15 C64 15 73 22 72 39 C66 32 57 29 50 31 C42 29 34 32 28 39 Z" fill="${hairColor}"/>
          <path d="M34 22 C40 13 58 13 65 21" fill="none" stroke="${darkHair}" stroke-width="1.8" stroke-linecap="round" opacity="0.28"/>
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
        <path d="M39 72 L50 85 L61 72 Z" fill="${accent}" opacity="0.52"/>
      `;
    }
    if (shirtStyle === "collar") {
      return `
        ${baseTorso}
        <polygon points="39,72 50,82 43,84" fill="${collarLight}" opacity="0.92"/>
        <polygon points="61,72 50,82 57,84" fill="${collarLight}" opacity="0.92"/>
      `;
    }
    return baseTorso;
  }

  function _renderOneEye(uid, side, eyeColor, skinColor, dx, dy, lidLevel = 0) {
    const cx = side === "L" ? 40.5 : 59.5;
    const cy = 43.3;
    const clipId = `bl-eye-${side}-${uid}`;
    // Formato amendoado suave (altura menor e pupila maior = olhar natural, nunca arregalado)
    const eyeShape = `M ${cx - 5.6} ${cy + 0.3} C ${cx - 4.2} ${cy - 4.6}, ${cx + 4.2} ${cy - 4.6}, ${cx + 5.6} ${cy + 0.3} C ${cx + 4.2} ${cy + 4.4}, ${cx - 4.2} ${cy + 4.4}, ${cx - 5.6} ${cy + 0.3} Z`;
    const lidColor = _shadeColor(skinColor, -7);
    const lidLine = _skinToneStroke(skinColor, 0.85);
    const irisX = cx + dx;
    const irisY = cy + dy;

    let lidOverlay = "";
    if (lidLevel > 0) {
      const lidBottom = lidLevel === 2 ? cy + 0.4 : cy - 0.9;
      lidOverlay = `
        <rect x="${cx - 7}" y="${cy - 6}" width="14" height="${lidBottom - (cy - 6)}" fill="${lidColor}"/>
        <path d="M ${cx - 5.6} ${lidBottom} Q ${cx} ${lidBottom + 1.1} ${cx + 5.6} ${lidBottom}" fill="none" stroke="${lidLine}" stroke-width="1.35" stroke-linecap="round"/>
      `;
    }

    return `
      <defs>
        <clipPath id="${clipId}">
          <path d="${eyeShape}"/>
        </clipPath>
      </defs>
      <path d="${eyeShape}" fill="#ffffff"/>
      <g clip-path="url(#${clipId})">
        <circle cx="${irisX}" cy="${irisY}" r="3.9" fill="${eyeColor}"/>
        <circle cx="${irisX}" cy="${irisY}" r="2.2" fill="#0f172a" opacity="0.88"/>
        <circle cx="${irisX + 1.05}" cy="${irisY - 1.15}" r="0.95" fill="#ffffff"/>
        ${lidOverlay}
      </g>
    `;
  }

  function _getFaceFeatures(expression, eyeColor, skinColor, hairColor, uid, faceDetails = "none") {
    const noseColor = _skinToneStroke(skinColor, 0.55);
    const strokeTone = _skinToneStroke(skinColor, 1.0);
    const detailTone = _skinToneStroke(skinColor, 0.65);
    const browColor = _shadeColor(hairColor || "#5c3a21", -5);

    const nose = `<path d="M48.8 47.4 Q50 45.4 51.2 47.4 Q52.2 50.2 50 50.5 Q47.8 50.2 48.8 47.4 Z" fill="${noseColor}"/>`;

    // Sobrancelhas finas e naturais (apenas leves arcos discretos)
    const brows = `
      <path d="M36 36.8 Q40.5 35.3 44.5 36.8" fill="none" stroke="${browColor}" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
      <path d="M55.5 36.8 Q59.5 35.3 64 36.8" fill="none" stroke="${browColor}" stroke-width="1.5" stroke-linecap="round" opacity="0.65"/>
    `;

    let expr = expression || "smile_right";
    // Compatibilidade com nomes antigos salvos no perfil
    if (expr === "smile") expr = "smile_right";
    if (expr === "calm") expr = "lidded_calm";
    if (expr === "wink") expr = "wink_smile";

    let eyes = "";
    let mouth = "";

    if (expr === "smile_left") {
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, -1.6, 0, 0) +
             _renderOneEye(uid, "R", eyeColor, skinColor, -1.6, 0, 0);
      mouth = `<path d="M44.5 56.5 Q50.2 59.8 56 56.3" fill="none" stroke="${strokeTone}" stroke-width="1.75" stroke-linecap="round"/>`;
    } else if (expr === "cheeky_grin") {
      // Olhar levemente vesguinho estilo Duolingo + boca aberta fofa e contida
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 1.7, 0.1, 0) +
             _renderOneEye(uid, "R", eyeColor, skinColor, -1.7, 0.1, 0);
      const mClip = `bl-mclip-${uid}`;
      mouth = `
        <defs><clipPath id="${mClip}"><path d="M44 55.2 Q50 54.4 55.6 55.6 Q55.2 60.4 49.8 60.6 Q44.4 60.3 44 55.2 Z"/></clipPath></defs>
        <path d="M44 55.2 Q50 54.4 55.6 55.6 Q55.2 60.4 49.8 60.6 Q44.4 60.3 44 55.2 Z" fill="#881337"/>
        <g clip-path="url(#${mClip})">
          <path d="M43.5 54.5 Q50 56.2 56 55 L56 53 L43.5 53 Z" fill="#ffffff"/>
          <ellipse cx="49.8" cy="60.1" rx="3.4" ry="1.6" fill="#fb7185"/>
        </g>
      `;
    } else if (expr === "happy_open") {
      // Olhar simpático lateral + sorriso aberto inclinado estilo Duolingo (sem língua pra fora!)
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 1.4, 0.2, 1) +
             _renderOneEye(uid, "R", eyeColor, skinColor, 1.4, 0.2, 1);
      const mClip = `bl-mclip-${uid}`;
      mouth = `
        <defs><clipPath id="${mClip}"><path d="M43.2 55.2 Q50 53.9 56.2 55.7 Q55.6 61.5 49.5 61.7 Q43.8 61.2 43.2 55.2 Z"/></clipPath></defs>
        <path d="M43.2 55.2 Q50 53.9 56.2 55.7 Q55.6 61.5 49.5 61.7 Q43.8 61.2 43.2 55.2 Z" fill="#881337"/>
        <g clip-path="url(#${mClip})">
          <path d="M42.8 54.6 Q50 56.6 56.6 55.4 L56.6 52.8 L42.8 52.8 Z" fill="#ffffff"/>
          <ellipse cx="49.5" cy="61.2" rx="3.8" ry="1.8" fill="#fb7185"/>
        </g>
      `;
    } else if (expr === "lidded_smile") {
      // Olhos com pálpebra suave + sorriso leve
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 0.9, 0.7, 1) +
             _renderOneEye(uid, "R", eyeColor, skinColor, 0.9, 0.7, 1);
      mouth = `<path d="M44 56.4 Q50 60.2 56 56.4" fill="none" stroke="${strokeTone}" stroke-width="1.75" stroke-linecap="round"/>`;
    } else if (expr === "lidded_calm") {
      // Pálpebra mais relaxada + expressão serena
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 0, 0.8, 2) +
             _renderOneEye(uid, "R", eyeColor, skinColor, 0, 0.8, 2);
      mouth = `<path d="M45 57.2 Q50 59.3 55 57.2" fill="none" stroke="${strokeTone}" stroke-width="1.7" stroke-linecap="round"/>`;
    } else if (expr === "wink_smile") {
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 1.5, 0, 0) +
             `<path d="M54.6 43.8 Q59.5 40.5 64.4 43.8" fill="none" stroke="${strokeTone}" stroke-width="1.85" stroke-linecap="round"/>`;
      mouth = `<path d="M44.5 56.4 Q50.5 59.8 56 56.2" fill="none" stroke="${strokeTone}" stroke-width="1.75" stroke-linecap="round"/>`;
    } else if (expr === "smirk") {
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 1.6, -0.3, 1) +
             _renderOneEye(uid, "R", eyeColor, skinColor, 1.6, -0.3, 1);
      mouth = `<path d="M45.5 57.2 Q51.5 59.2 56.2 55.6" fill="none" stroke="${strokeTone}" stroke-width="1.75" stroke-linecap="round"/>`;
    } else if (expr === "joy_closed") {
      eyes = `
        <path d="M35.6 43.8 Q40.5 40.2 45.4 43.8" fill="none" stroke="${strokeTone}" stroke-width="1.85" stroke-linecap="round"/>
        <path d="M54.6 43.8 Q59.5 40.2 64.4 43.8" fill="none" stroke="${strokeTone}" stroke-width="1.85" stroke-linecap="round"/>
      `;
      mouth = `<path d="M43.8 56 Q50 60.8 56.2 56" fill="none" stroke="${strokeTone}" stroke-width="1.8" stroke-linecap="round"/>`;
    } else {
      // Padrão: smile_right (olhando de lado suavemente + traço fino quente)
      eyes = _renderOneEye(uid, "L", eyeColor, skinColor, 1.6, 0, 0) +
             _renderOneEye(uid, "R", eyeColor, skinColor, 1.6, 0, 0);
      mouth = `<path d="M44 56.5 Q50 60 56 56.5" fill="none" stroke="${strokeTone}" stroke-width="1.75" stroke-linecap="round"/>`;
    }

    let details = "";
    if (faceDetails === "lines_soft" || faceDetails === "lines_mature") {
      const op = faceDetails === "lines_mature" ? "0.52" : "0.42";
      const sw = faceDetails === "lines_mature" ? "1.25" : "1.1";
      details = `
        <path d="M33.2 42.6 Q31.4 44.2 33 45.8" fill="none" stroke="${detailTone}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>
        <path d="M66.8 42.6 Q68.6 44.2 67 45.8" fill="none" stroke="${detailTone}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>
        <path d="M39.5 52.8 Q37.5 56.2 38.8 59.2" fill="none" stroke="${detailTone}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>
        <path d="M60.5 52.8 Q62.5 56.2 61.2 59.2" fill="none" stroke="${detailTone}" stroke-width="${sw}" stroke-linecap="round" opacity="${op}"/>
      `;
      if (faceDetails === "lines_mature") {
        details += `
          <path d="M43 31.8 Q50 30.8 57 31.8" fill="none" stroke="${detailTone}" stroke-width="1.15" stroke-linecap="round" opacity="0.38"/>
          <path d="M37 47.4 Q40.5 48.8 43.5 47.7" fill="none" stroke="${detailTone}" stroke-width="1.05" stroke-linecap="round" opacity="0.35"/>
          <path d="M56.5 47.7 Q59.5 48.8 63 47.4" fill="none" stroke="${detailTone}" stroke-width="1.05" stroke-linecap="round" opacity="0.35"/>
        `;
      }
    } else if (faceDetails === "freckles") {
      details = `
        <circle cx="35.5" cy="50.5" r="0.9" fill="${detailTone}" opacity="0.5"/>
        <circle cx="38.2" cy="51.8" r="0.8" fill="${detailTone}" opacity="0.45"/>
        <circle cx="36.2" cy="53.1" r="0.8" fill="${detailTone}" opacity="0.45"/>
        <circle cx="64.5" cy="50.5" r="0.9" fill="${detailTone}" opacity="0.5"/>
        <circle cx="61.8" cy="51.8" r="0.8" fill="${detailTone}" opacity="0.45"/>
        <circle cx="63.8" cy="53.1" r="0.8" fill="${detailTone}" opacity="0.45"/>
      `;
    }

    return `${brows}${details}${eyes}${nose}${mouth}`;
  }

  function _getAccessories(glasses, glassesColor, earrings, facialHair, hairColor) {
    let out = "";

    // Barba / Bigode (atrás dos óculos)
    if (facialHair === "mustache") {
      out += `<path d="M40.5 54.4 Q45.2 50.8 50 53.2 Q54.8 50.8 59.5 54.4" fill="none" stroke="${hairColor}" stroke-width="3.5" stroke-linecap="round"/>`;
    } else if (facialHair === "goatee") {
      out += `<path d="M44 62 Q50 66.5 56 62 L54 66 Q50 68 46 66 Z" fill="${hairColor}"/>`;
    } else if (facialHair === "beard") {
      out += `<path d="M29.2 51 C29.5 65.5 39 69.5 50 69.5 C61 69.5 70.5 65.5 70.8 51 C66 56 60 58 50 58 C40 58 34 56 29.2 51 Z" fill="${hairColor}" opacity="0.92"/>`;
    }

    // Brincos
    if (earrings === "studs") {
      out += `<circle cx="25.8" cy="50" r="1.9" fill="#facc15"/><circle cx="74.2" cy="50" r="1.9" fill="#facc15"/>`;
    } else if (earrings === "hoops") {
      out += `
        <circle cx="25.8" cy="52" r="3.2" fill="none" stroke="#facc15" stroke-width="1.7"/>
        <circle cx="74.2" cy="52" r="3.2" fill="none" stroke="#facc15" stroke-width="1.7"/>
      `;
    }

    // Óculos (estilo colorido Duolingo!)
    if (glasses === "round") {
      out += `
        <circle cx="40.5" cy="43.2" r="7.8" fill="none" stroke="${glassesColor}" stroke-width="2.4"/>
        <circle cx="59.5" cy="43.2" r="7.8" fill="none" stroke="${glassesColor}" stroke-width="2.4"/>
        <path d="M48.3 43 Q50 41.6 51.7 43" fill="none" stroke="${glassesColor}" stroke-width="2.4"/>
      `;
    } else if (glasses === "square") {
      out += `
        <rect x="32.2" y="36.6" width="16.2" height="12.8" rx="3.8" fill="none" stroke="${glassesColor}" stroke-width="2.4"/>
        <rect x="51.6" y="36.6" width="16.2" height="12.8" rx="3.8" fill="none" stroke="${glassesColor}" stroke-width="2.4"/>
        <line x1="48.4" y1="42" x2="51.6" y2="42" stroke="${glassesColor}" stroke-width="2.4"/>
      `;
    } else if (glasses === "sunglasses") {
      out += `
        <rect x="32.2" y="36.6" width="16.2" height="12.8" rx="3.8" fill="#0f172a" stroke="${glassesColor}" stroke-width="2.1" opacity="0.9"/>
        <rect x="51.6" y="36.6" width="16.2" height="12.8" rx="3.8" fill="#0f172a" stroke="${glassesColor}" stroke-width="2.1" opacity="0.9"/>
        <line x1="48.4" y1="41.8" x2="51.6" y2="41.8" stroke="${glassesColor}" stroke-width="2.3"/>
      `;
    }

    return out;
  }

  /**
   * Renderiza o avatar da pessoa.
   * options:
   * - framed (default true): mostra o círculo colorido recortado. Quando false, renderiza sem círculo (ideal para as miniaturas do editor).
   * - focus ("full" | "face" | "hair" | "glasses" | "outfit"): ajusta o zoom do viewBox para destacar a parte editada.
   */
  function renderPersonAvatar(config, moodOverride = null, size = 48, options = {}) {
    const cfg = { ...DEFAULT_AVATAR_CONFIG, ...(config || {}) };
    const framed = options.framed !== false;
    const focus = options.focus || "full";
    const uid = ++_svgUidCounter;
    const clipId = `bl-av-clip-${uid}`;
    const neckShadow = _shadeColor(cfg.skin, -10);
    const earInner = _skinToneStroke(cfg.skin, 0.45);
    const hairLayers = _getHairLayers(cfg.hair, cfg.hairColor);
    const expr = moodOverride === "happy" ? "happy_open" : cfg.expression;

    let viewBox = "0 0 100 100";
    if (!framed) {
      if (focus === "face" || focus === "glasses") {
        viewBox = "20 18 60 56";
      } else if (focus === "hair") {
        viewBox = "18 7 64 64";
      } else if (focus === "outfit") {
        viewBox = "10 18 80 82";
      }
    }

    const coreLayers = `
      <!-- Cabelo traseiro -->
      ${hairLayers.back}
      <!-- Pescoço e tronco preenchendo até a borda inferior -->
      <rect x="42" y="61" width="16" height="16" rx="4" fill="${neckShadow}"/>
      ${_getShirtLayer(cfg.shirtStyle, cfg.shirtColor)}
      <!-- Orelhas -->
      <circle cx="28" cy="47" r="4.8" fill="${cfg.skin}"/>
      <circle cx="72" cy="47" r="4.8" fill="${cfg.skin}"/>
      <circle cx="27.6" cy="47.2" r="1.9" fill="${earInner}" opacity="0.45"/>
      <circle cx="72.4" cy="47.2" r="1.9" fill="${earInner}" opacity="0.45"/>
      <!-- Cabeça estilo geométrico arredondado -->
      <rect x="29" y="25" width="42" height="41" rx="17" fill="${cfg.skin}"/>
      <!-- Expressão facial (olhos naturais com pálpebra + boca suave) -->
      ${_getFaceFeatures(expr, cfg.eyeColor, cfg.skin, cfg.hairColor, uid, cfg.faceDetails)}
      <!-- Cabelo frontal encaixado na cabeça -->
      ${hairLayers.front}
      <!-- Barba, brincos e óculos -->
      ${_getAccessories(cfg.glasses, cfg.glassesColor, cfg.earrings, cfg.facialHair, cfg.hairColor)}
    `;

    if (framed) {
      return `
        <svg viewBox="0 0 100 100" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Avatar do Usuário">
          <defs>
            <clipPath id="${clipId}">
              <circle cx="50" cy="50" r="49"/>
            </clipPath>
          </defs>
          <circle cx="50" cy="50" r="49" fill="${cfg.bgColor}"/>
          <g clip-path="url(#${clipId})">
            ${coreLayers}
          </g>
        </svg>
      `.trim();
    }

    return `
      <svg viewBox="${viewBox}" width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" aria-label="Miniatura de Avatar">
        ${coreLayers}
      </svg>
    `.trim();
  }

  window.BemLembradoAvatars = {
    getDefaultConfig() {
      return { ...DEFAULT_AVATAR_CONFIG };
    },
    renderSvg(config, moodOverride = null, size = 48, options = {}) {
      return renderPersonAvatar(config, moodOverride, size, options);
    },
    renderMascot(mood = "happy", size = 56) {
      return renderMascot(mood, size);
    }
  };
})();
