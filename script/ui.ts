import * as Locale from "./locale";
import * as HTML from "./html";
import * as SVG from "./svg";
// import * as Control from "./control";
export const setAriaHidden = (element: HTMLElement | SVGElement, hidden: boolean) =>
{
    const attributeKey = "aria-hidden";
    if (hidden)
    {
        const attribute = document.createAttribute(attributeKey);
        attribute.value = "true";
        element.attributes.setNamedItem(attribute);
    }
    else
    {
        if (element.attributes.getNamedItem(attributeKey))
        {
            element.attributes.removeNamedItem(attributeKey);
        }
    }
};
export const updateRoundBar = (button: HTMLButtonElement, properties: { low: number, high: number, rotate: number, } | boolean) =>
{
    // console.log("updateRoundBar", button, properties);
    /* For older environments where the 'initial-value' setting isn't supported, all values must be specified. */
    if (typeof properties === "boolean")
    {
        HTML.setStyle(button, "--low", "0");
        HTML.setStyle(button, "--high", properties ? "1" : "0");
        HTML.setStyle(button, "--rotate", "0");
    }
    else
    {
        HTML.setStyle(button, "--low", properties.low.toFixed(3));
        HTML.setStyle(button, "--high", properties.high.toFixed(3));
        HTML.setStyle(button, "--rotate", properties.rotate.toFixed(3));
    }
};
export const viewList = HTML.getElementById("div", "view-list");
export const rulerView = HTML.getElementById("div", "ruler-view");
export const rulerSvg = SVG.getElementById("svg", "ruler-svg");
export const cursorLaneSvg = SVG.getElementById("svg", "cursor-lane-svg");
export const gridView = HTML.getElementById("div", "grid-view");
export const graphView = HTML.getElementById("div", "graph-view");
export const cursorLaneBezel = HTML.getElementById("button", "cursor-lane-bezel");
export const rulerNewSlidePanel = HTML.getElementById("div", "ruler-new-slide-panel");
export const addSlideButton = HTML.getElementById("button", "add-slide-button");
export const addInvertedSlideButton = HTML.getElementById("button", "add-inverted-slide-button");
//export const addLaneButton = HTML.getElementById("button", "add-lane-button");
export const addCursorButton = HTML.getElementById("button", "add-cursor-button");
export const addSiDigitLaneButton = HTML.getElementById("button", "add-si-digit-lane-button");
export const addEnDigitLaneButton = HTML.getElementById("button", "add-en-digit-lane-button");
export const addJaDigitLaneButton = HTML.getElementById("button", "add-ja-digit-lane-button");
export const addSquaredLaneButton = HTML.getElementById("button", "add-squared-lane-button");
export const addCubedLaneButton = HTML.getElementById("button", "add-cubed-lane-button");
export const addSquareRootLaneButton = HTML.getElementById("button", "add-square-root-lane-button");
export const addCubeRootLaneButton = HTML.getElementById("button", "add-cube-root-lane-button");
export const addExponentialLaneButton = HTML.getElementById("button", "add-exponential-lane-button");
export const addExponential2LaneButton = HTML.getElementById("button", "add-exponential2-lane-button");
export const addExponential10LaneButton = HTML.getElementById("button", "add-exponential10-lane-button");
export const addLogarithmicLaneButton = HTML.getElementById("button", "add-logarithmic-lane-button");
export const addLogarithmic2LaneButton = HTML.getElementById("button", "add-logarithmic2-lane-button");
export const addLogarithmic10LaneButton = HTML.getElementById("button", "add-logarithmic10-lane-button");
export const addSineLaneButton = HTML.getElementById("button", "add-sine-lane-button");
export const addCosineLaneButton = HTML.getElementById("button", "add-cosine-lane-button");
export const addTangentLaneButton = HTML.getElementById("button", "add-tangent-lane-button");
export const addSecantLaneButton = HTML.getElementById("button", "add-secant-lane-button");
export const addCosecantLaneButton = HTML.getElementById("button", "add-cosecant-lane-button");
export const addCotangentLaneButton = HTML.getElementById("button", "add-cotangent-lane-button");
export const addArcsineLaneButton = HTML.getElementById("button", "add-arcsine-lane-button");
export const addArccosineLaneButton = HTML.getElementById("button", "add-arccosine-lane-button");
export const addArctangentLaneButton = HTML.getElementById("button", "add-arctangent-lane-button");
export const addArcsecantLaneButton = HTML.getElementById("button", "add-arcsecant-lane-button");
export const addArccosecantLaneButton = HTML.getElementById("button", "add-arccosecant-lane-button");
export const addArccotangentLaneButton = HTML.getElementById("button", "add-arccotangent-lane-button");
export const addPrimeNumbersLaneButton = HTML.getElementById("button", "add-prime-numbers-lane-button");
export const addPrimeDecompositionLaneButton = HTML.getElementById("button", "add-prime-decomposition-lane-button");
export const addSizeLaneButton = HTML.getElementById("button", "add-size-lane-button");
export const addAreaLaneButton = HTML.getElementById("button", "add-area-lane-button");
export const addVolumeLaneButton = HTML.getElementById("button", "add-volume-lane-button");
export const addMassLaneButton = HTML.getElementById("button", "add-mass-lane-button");
export const addTimeLaneButton = HTML.getElementById("button", "add-time-lane-button");
export const addSpeedLaneButton = HTML.getElementById("button", "add-speed-lane-button");
export const addEnergyLaneButton = HTML.getElementById("button", "add-energy-lane-button");
export const addTemperatureLaneButton = HTML.getElementById("button", "add-temperature-lane-button");
export const addCountingLaneButton = HTML.getElementById("button", "add-counting-lane-button");
export const addSoundFrequencyLaneButton = HTML.getElementById("button", "add-sound-frequency-lane-button");
export const addEmwWavelengthLaneButton = HTML.getElementById("button", "add-emw-wavelength-lane-button");
export const addEmwFrequencyLaneButton = HTML.getElementById("button", "add-emw-frequency-lane-button");
export const addEmwEnergyLaneButton = HTML.getElementById("button", "add-emw-energy-lane-button");
export const addHistoryLaneButton = HTML.getElementById("button", "add-history-lane-button");
export const rulerHelpPanel = HTML.getElementById("div", "ruler-help-panel");
export namespace SavePanel
{
    export const saveAsSvgImageButton = HTML.getElementById("button", "save-svg-image-button");
    export const saveAsPngImageButton = HTML.getElementById("button", "save-png-image-button");
    export const copyAsPngButton = HTML.getElementById("button", "copy-as-png-button");
    export const copyAsUrlButton = HTML.getElementById("button", "copy-as-url-button");
}
export namespace SettingsPanel
{
    export const languageSelect = HTML.getElementById("select", "language-select");
    export const themeSelect = HTML.getElementById("select", "theme-select");
    export const threeDigitSeparatorSelect = HTML.getElementById("select", "three-digit-separator-select");
    export const exponentFormatSelect = HTML.getElementById("select", "exponent-format-select");
    export const exponentMultipleOfThreeCheckbox = HTML.getElementById("input", "exponent-multiple-of-three-checkbox");
    export const approximateInfinitySmallAsZeroCheckbox = HTML.getElementById("input", "approximate-infinity-small-as-zero-checkbox");
    export const approximateSymbolSelect = HTML.getElementById("select", "approximate-symbol-select");
    export const rangeSymbolSelect = HTML.getElementById("select", "range-symbol-select");
    export const orSymbolSelect = HTML.getElementById("select", "or-symbol-select");
    export const showCursorCheckbox = HTML.getElementById("input", "show-cursor-checkbox");
    export const showHorizontalRulesCheckbox = HTML.getElementById("input", "show-horizontal-rules-checkbox");
}
export namespace ControlPanel
{
    export const element = HTML.getElementById("div", "control-panel");
    export const viewModeButton = HTML.getElementById("button", "view-mode-button");
    export const viewScaleButton = HTML.getElementById("button", "view-scale-button");
    export const viewScalePanel = HTML.getElementById("div", "view-scale-panel");
    export const viewScaleRange = HTML.getElementById("input", "view-scale-range");
    export const viewLockButton = HTML.getElementById("button", "view-lock-button");
    export const fullscreenButton = HTML.getElementById("button", "fullscreen-button");
    export const fullscreenEnabled = document.fullscreenEnabled || (<any>document).webkitFullscreenEnabled;
}
export namespace ToastPanel
{
    export const element = HTML.getElementById("div", "toast-panel");
    export const makeEntry = (message: string, style?: "error"): HTMLDivElement =>
    {
        const entry = HTML.make
        ({
            tag: "div",
            class: ["toast-entry", "slide-up-fade-in", ...(style ? [style] : [])].join(" "),
            children:
            [{
                tag: "span",
                class: "toast-message",
                textContent: message,
            }],
        });
        ToastPanel.element.appendChild(entry);
        return entry;
    };
    export const removeEntry = (entry: HTMLDivElement): void =>
    {
        entry.classList.remove("slide-up-fade-in");
        entry.classList.add("slide-down-fade-out");
        entry.addEventListener
        (
            "animationend", () =>
            {
                entry.remove();
            }
        );
    };
    export const show = (data: { message: string; style?: "error"; duration?: number; }): void =>
    {
        const entry = makeEntry(data.message, data.style);
        const duration = data.duration ?? 3000;
        setTimeout(() => removeEntry(entry), duration);
    };
};
export const updateLanguage = () =>
{
    document.querySelectorAll("span[data-lang-key]").forEach((element) =>
    {
        const key = element.getAttribute("data-lang-key");
        if (key)
        {
            element.textContent = Locale.map(key as Locale.Label);
        }
    });
};
export const initialize = () =>
{
    SettingsPanel.languageSelect.innerHTML = "";
    for (const language of Locale.getLocaleList())
    {
        const option = document.createElement("option");
        option.value = language;
        option.textContent = "Auto" === language ?
            Locale.map("Auto"):
            `${language}${Locale.getColonSuffix()} ${Locale.toRtl(Locale.map("lang-label", language as Locale.Language), Locale.isRtl() && Locale.isLtr(language as Locale.Language))}`;
        SettingsPanel.languageSelect.appendChild(option);
    };
    if ( ! ControlPanel.fullscreenEnabled)
    {
        ControlPanel.fullscreenButton.style.display = "none";
    }
    setAriaHidden(ControlPanel.fullscreenButton, ! ControlPanel.fullscreenEnabled);
};

