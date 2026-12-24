// import * as Model from "./model";
import * as Url from "./url";
import * as Type from "./type";
import * as Calculation from "./calculation";
import * as Environment from "./environment";
import * as View from "./view";
import * as Model from "./model";
import * as UI from "./ui";
import * as Render from "./render";
import * as Ruler from "./ruler";
import * as Grid from "./grid";
import * as Graph from "./graph";
import * as Command from "./command";
import config from "@resource/config.json";
export const toggleFullScreen = () =>
{
    const elem = document.documentElement;
    if (document.fullscreenEnabled)
    {
        if ( ! document.fullscreenElement)
        {
            elem.requestFullscreen();
        }
        else
        {
            document.exitFullscreen();
        }
    }
    else
    {
        if ((<any>document).webkitFullscreenEnabled)
        {
            if ( ! (<any>document).webkitFullscreenElement)
            {
                (<any>elem).webkitRequestFullscreen();
            }
            else
            {
                (<any>document).webkitExitFullscreen();
            }
        }
    }
};
export const updateFullscreenRoundBar = () =>
{
    const isFullscreen = document.fullscreenElement || (<any>document).webkitFullscreenElement;
    UI.updateRoundBar(UI.ControlPanel.fullscreenButton, Boolean(isFullscreen));
};
export const zoomIn = (): void =>
    zoom(config.view.zooomUnit);
export const zoomOut = (): void =>
    zoom(-config.view.zooomUnit);
export type ZoomCenterEvent = PointerEvent | WheelEvent;
export const getZoomCenter = (event?: ZoomCenterEvent): number =>
{
    const { slide, lane } = Model.getRootSlideAndRootLane();
    const cursorPosition = Model.getPositionAt(slide, lane, Model.data.cursor[0], View.data);
    if (undefined !== event)
    {
        const zoomCenter = event.clientY;
        if (0 <= zoomCenter && zoomCenter <= window.innerHeight && 50 <= Math.abs(zoomCenter -cursorPosition))
        {
            return zoomCenter;
        }
    }
    if (undefined !== cursorPosition && 0 <= cursorPosition && cursorPosition <= window.innerHeight)
    {
        return cursorPosition;
    }
    return window.innerHeight / 2;
};
export const zoom = (delta: number, event?: ZoomCenterEvent): void =>
{
    const current = View.data.viewScaleExponent;
    const next = Math.min(config.view.maxZoomLevel, Math.max(config.view.minZoomLevel, current +delta));
    const { slide, lane } = Model.getRootSlideAndRootLane();
    const zoomCenter = getZoomCenter(event);
    // const cursorValues = Model.getCursorValues(View.data);
    const centerValue = Model.getValueAt(slide, lane, zoomCenter, View.data) ?? (delta < 0 ? Calculation.MIN_VALUE : Calculation.MAX_VALUE);
    View.setViewScaleExponent(next);
    const temporaryCursorPosition = Model.getPositionAt(slide, lane, centerValue, View.data);
    verticalScroll("NOSNAP", temporaryCursorPosition - zoomCenter);
    // const newCursorPosition = Model.getPositionAt(slide, lane, centerValue, View.data);
    // for(let i = 1; i < cursorValues.length; ++i)
    // {
    //     const cursorValue = cursorValues[i];
    //     if (undefined !== cursorValue)
    //     {
    //         const slide = Model.data.slides[i];
    //         const lane = slide.lanes[0];
    //         const cursorPosition = Model.getPositionAt(slide, lane, cursorValue, View.data);
    //         shiftSlide(slide, cursorPosition -newCursorPosition);
    //     }
    // }
    Render.markDirty();
    Command.updateViewScaleRoundBar();
    console.log(`Zoomed(${delta}): ${current} -> ${next}`);
};
export const zoomByRange = (value: number): void =>
    zoom(Command.getViewScaleExponentFromRate(value *0.01) -View.data.viewScaleExponent);
export const shiftSlide = (event: Ruler.SnapPositionEvent, slide: Type.SlideUnit, delta: number): void =>
{
    const { anchorSlide, anchorLane } = Model.getAnchorSlideAndLane(slide);
    if (undefined === anchorSlide || undefined === anchorLane || View.isLocked())
    {
        // const current = Model.data.offset.y;
        // const next = current -delta;
        // const lane = slide.lanes[0];
        // const halfWindowHeight = window.innerHeight / 2;
        // const minPosition = (Model.getRawViewPositionAt(slide, lane, Number.MIN_VALUE, View.data) ?? -Number.MAX_VALUE) +halfWindowHeight;
        // const maxPosition = (Model.getRawViewPositionAt(slide, lane, Number.MAX_VALUE, View.data) ?? Number.MAX_VALUE) +halfWindowHeight;
        // Model.data.offset.y = Math.min(maxPosition, Math.max(minPosition, next));
        // Render.markDirty();
        const current = Model.data.offset.y;
        const next = current -delta;
        const halfWindowHeight = window.innerHeight / 2;
        const { slide, lane } = Model.getRootSlideAndRootLane();
        const minPosition = (Model.getRawViewPositionAt(slide, lane, Calculation.MIN_VALUE, View.data) ?? -Calculation.MAX_VALUE) +halfWindowHeight;
        const maxPosition = (Model.getRawViewPositionAt(slide, lane, Calculation.MAX_VALUE, View.data) ?? Calculation.MAX_VALUE) +halfWindowHeight;
        Model.data.offset.y = Math.min(maxPosition, Math.max(minPosition, next));
        Render.markDirty();
    }
    else
    {
        const currentPosition = Model.getPositionAt(anchorSlide, anchorLane, slide.anchor, View.data);
        const nextPosition = currentPosition -(delta +verticalSnapDelta);
        const snappedNextPosition = Ruler.snapVerticalPosition(event, View.data, nextPosition, Model.getSnapReferenceLaneIndex(slide));
        updateVerticalSnapDelta(snappedNextPosition - nextPosition);
        const nextValue = Model.getValueAt(anchorSlide, anchorLane, snappedNextPosition, View.data);
        if (undefined === nextValue)
        {
            console.warn(`🦋 FIXME: shiftSlide: nextValue is undefined, currentPosition=${currentPosition}, delta=${delta}`);
        }
        else
        {
            slide.anchor = Calculation.clamp(Calculation.getNumberOrNaN(nextValue.value));
            for(let i = Model.getLaneIndex(slide.lanes[0]); i < Model.getAllLaneCount(); ++i)
            {
                Render.markDirty(`LANE:${i}`);
            }
        }
    }
};
export const verticalScroll = (event: Ruler.SnapPositionEvent, delta: number, slide: Type.SlideUnit = Model.getRootSlide()): void =>
{
    // Model.data.slides.forEach(slide => shiftSlide(slide, delta));
    shiftSlide(event, slide, delta);
};
export const horizontalScroll = (event: Ruler.SnapPositionEvent, delta: number): void =>
{
    const current = Model.data.offset.x;
    const min = 0;
    const max = Math.max(0, Ruler.getRulerWidth() - (window.innerWidth -(UI.rulerNewSlidePanel.clientWidth +UI.rulerHelpPanel.clientWidth)));
    const next = Math.min(max, Math.max(min, current +delta -horizontalSnapDelta));
    const snappedPosition = Ruler.snapHorizontalPosition(event, next);
    updateHorizontalSnapDelta(snappedPosition - next);
    Model.data.offset.x = snappedPosition;
    Render.markDirty();
    // Render.resize();
};
export const resetZoom = (): void =>
{
    const current = View.data.viewScaleExponent;
    const next = config.view.defaultZoomLevel;
    View.setViewScaleExponent(next);
    Render.markDirty();
    console.log(`Zoom reset: ${current} -> ${next}`);
};
let touchZoomPreviousDistance: number | null = null;
let verticalSnapDelta = 0;
const updateVerticalSnapDelta = (value: number): unknown =>
    verticalSnapDelta = Math.min(Math.max(value, -32), 32);
let horizontalSnapDelta = 0;
const updateHorizontalSnapDelta = (value: number): unknown =>
    horizontalSnapDelta = Math.min(Math.max(value, -200), 200);
const activeTouches = new Map<number, { x: number; y: number, type: string }>();
export const bindCommandToButton = (button: HTMLButtonElement, command: () => void): void => button.addEventListener
(
    "click",
    event =>
    {
        event.preventDefault();
        command();
    }
);
export const initialize = () =>
{
    console.log("Event initialized");
    window.addEventListener
    (
        "hashchange",
        () => 
        {
            Url.reloadParameters();
            Command.loadFromUrl();
        }
    );
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => Command.updateTheme());
    window.addEventListener
    (
        "resize",
        () =>
        {
            Render.resize();
            verticalScroll("NOSNAP", 0);
            horizontalScroll("NOSNAP", 0);
            // Render.markDirty();
        }
    );
    window.addEventListener
    (
        "wheel",
        event =>
        {
            if (Environment.isApple() ? (event.metaKey && event.ctrlKey): (event.ctrlKey && event.altKey))
            {
                event.preventDefault();
                const { slide, lane } = Model.getRootSlideAndRootLane();
                const cursorPosition = Model.getPositionAt(slide, lane, Model.data.cursor[0], View.data) ?? 0;
                updateVerticalSnapDelta(Ruler.slideCursor(Model.data, View.data, 0, event, cursorPosition -(-event.deltaY +verticalSnapDelta)));
                const newCursorPosition = Model.getPositionAt(slide, lane, Model.data.cursor[0], View.data) ?? 0;
                const cursorDelta = newCursorPosition -cursorPosition;
                verticalScroll(event, cursorDelta, Model.getRootSlide());
            }
            else
            if (event.shiftKey && (Environment.isApple() ? event.metaKey: event.ctrlKey))
            {
                event.preventDefault();
                zoom(event.deltaY * config.view.zoomRate, event);
            }
            else
            if (Environment.isApple() ? event.ctrlKey: event.altKey)
            {
                // event.preventDefault(); トラックパッドでのピンチ操作時、ユーザーが CTRL キーを押下してなくても、イベント処理上、event.ctrlKey が true になるため、preventDefault() を呼び出すと、ブラウザ標準のズーム動作が阻害される。 / EN: When using a trackpad pinch gesture, even if the user does not press the CTRL key, event.ctrlKey becomes true in the event processing, so calling preventDefault() will interfere with the browser's standard zoom behavior.
                const { slide, lane } = Model.getRootSlideAndRootLane();
                const cursorPosition = Model.getPositionAt(slide, lane, Model.data.cursor[0], View.data) ?? 0;
                updateVerticalSnapDelta(Ruler.slideCursor(Model.data, View.data, 0, event, cursorPosition -(event.deltaY +verticalSnapDelta)));
            }
            else
            {
                verticalScroll
                (
                    event,
                    event.deltaY,
                    Model.getSlideFromLane
                    (
                        Model.getLane
                        (
                            Ruler.getLaneIndexFromPosition(event.clientX +Model.data.offset.x) ?? 0
                        )
                    )
                );
                horizontalScroll(event, event.deltaX);
            }
        },
        {
            passive: false,
        }
    );
    window.addEventListener
    (
        "keydown",
        event =>
        {
            if (event.shiftKey && (Environment.isApple() ? event.metaKey : event.ctrlKey))
            {
                switch(event.key)
                {
                case "+":
                case ";":
                case "=":
                    event.preventDefault();
                    zoomIn();
                    break;
                case "-":
                case "_":
                    event.preventDefault();
                    zoomOut();
                    break;
                case "0":
                    event.preventDefault();
                    resetZoom();
                    break;
                default:
                    console.log(`Keydown event: key=${event.key}`);
                    break;
                }
            }
            else
            {
                switch(event.key)
                {
                case "ArrowUp":
                    event.preventDefault();
                    verticalScroll(event, -config.view.scrollUnit);
                    break;
                case "ArrowDown":
                    event.preventDefault();
                    verticalScroll(event, config.view.scrollUnit);
                    break;
                case "ArrowLeft":
                    event.preventDefault();
                    horizontalScroll(event, config.view.scrollUnit);
                    break;
                case "ArrowRight":
                    event.preventDefault();
                    horizontalScroll(event, -config.view.scrollUnit);
                    break;
                case "f":
                    event.preventDefault();
                    toggleFullScreen();
                    break;
                case "l":
                    event.preventDefault();
                    View.setLocked(!View.isLocked());
                    Command.updateViewLockRoundBar();
                    console.log(`View lock toggled: ${View.isLocked()}`);
                    break;
                default:
                    console.log(`Keydown event: key=${event.key}`);
                    break;
                }
            }
        }
    );
    document.addEventListener("fullscreenchange", updateFullscreenRoundBar);
    document.addEventListener("webkitfullscreenchange", updateFullscreenRoundBar);
    UI.viewList.addEventListener
    (
        "pointerdown",
        event =>
        {
            //if ("touch" === event.pointerType)
            //{
                activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
                // prevent default to avoid browser gestures interfering if desired
                // keep passive false on pointerdown to allow preventDefault if necessary
                //event.preventDefault();
                touchZoomPreviousDistance = null;
            //}
        },
        {
            passive: false,
        }
    );
    UI.viewList.addEventListener
    (
        "pointerup",
        event =>
        {
            //if ("touch" === event.pointerType)
            //{
                activeTouches.delete(event.pointerId);
                touchZoomPreviousDistance = null;
            //}
        },
        {
            passive: false,
        }
    );
    UI.viewList.addEventListener
    (
        "pointercancel",
        event =>
        {
            //if ("touch" === event.pointerType)
            //{
                activeTouches.delete(event.pointerId);
                touchZoomPreviousDistance = null;
            //}
        },
        {
            passive: false,
        }
    );
    let pointerMoveTimeout: ReturnType<typeof setTimeout> | null = null;
    const clearPointerMoveTimeout = () =>
    {
        if (null !== pointerMoveTimeout)
        {
            clearTimeout(pointerMoveTimeout);
            pointerMoveTimeout = null;
        }
    };
    const forcePointerClear = () =>
    {
        clearPointerMoveTimeout();
        activeTouches.clear();
        touchZoomPreviousDistance = null;
    };
    UI.viewList.addEventListener
    (
        "pointermove",
        event =>
        {
            //if ("touch" === event.pointerType)
            //{
                if (activeTouches.has(event.pointerId))
                {
                    activeTouches.set(event.pointerId, { x: event.clientX, y: event.clientY, type: event.pointerType });
                    if (1 === activeTouches.size)
                    {
                        verticalScroll
                        (
                            event,
                            -event.movementY,
                            Model.getSlideFromLane
                            (
                                Model.getLane
                                (
                                    Ruler.getLaneIndexFromPosition(event.clientX +Model.data.offset.x) ?? 0
                                )
                            )
                        );
                        horizontalScroll(event, -event.movementX);
                    }
                    if (2 === activeTouches.size)
                    {
                        event.preventDefault();
                        const iter = activeTouches.values();
                        const a = iter.next().value;
                        const b = iter.next().value;
                        if (a && "touch" === a.type && b && "touch" === b.type)
                        {
                            const currentDistance = Math.hypot(b!.x - a!.x, b!.y - a!.y);
                            if (null !== touchZoomPreviousDistance)
                            {
                                const delta = currentDistance - touchZoomPreviousDistance;
                                if (Math.abs(delta) <= config.view.touchZoomThreshold)
                                {
                                    zoom(delta * config.view.zoomRate, event);
                                }
                            }
                            touchZoomPreviousDistance = currentDistance;
                        }
                        else
                        {
                            touchZoomPreviousDistance = null;
                        }
                    }
                    else
                    {
                        touchZoomPreviousDistance = null;
                    }
                }
                clearPointerMoveTimeout();
                pointerMoveTimeout = setTimeout(forcePointerClear, 350);
            //}
        },
        {
            passive: false,
        }
    );
    UI.popupSvg.addEventListener
    (
        "click",
        _event =>
        {
            // event.preventDefault();
            Render.clearPopup();
        }
    );
    UI.ControlPanel.viewModeButton.addEventListener
    (
        "click",
        event =>
        {
            event.preventDefault();
            const current = View.getViewMode();
            const next = Type.getNext(Type.viewModeList, current);
            View.setViewMode(next);
            Command.updateViewModeRoundBar();
            switch(next)
            {
            case "ruler":
                Render.setRenderer(Ruler.renderer);
                break;
            case "grid":
                Render.setRenderer(Grid.renderer);
                break;
            case "graph":
                Render.setRenderer(Graph.renderer);
                break;
            }
            Render.markDirty();
            console.log(`View mode changed: ${current} -> ${next}`);
        }
    );
    UI.ControlPanel.viewScaleButton.addEventListener
    (
        "click",
        event =>
        {
            event.preventDefault();
            UI.ControlPanel.viewScalePanel.classList.toggle("show", UI.ControlPanel.viewScaleButton.classList.toggle("on"));
        }
    );
    UI.ControlPanel.viewScaleRange.addEventListener
    (
        "input",
        () => zoomByRange(UI.ControlPanel.viewScaleRange.valueAsNumber)
    );
    UI.ControlPanel.viewScaleRange.addEventListener
    (
        "change",
        () => zoomByRange(UI.ControlPanel.viewScaleRange.valueAsNumber)
    );
    bindCommandToButton
    (
        UI.ControlPanel.viewLockButton,
        () =>
        {
            const locked = ! View.isLocked();
            View.setLocked(locked);
            Command.updateViewLockRoundBar();
            console.log(`View lock toggled: ${locked}`);
        }
    );
    bindCommandToButton(UI.ControlPanel.fullscreenButton, toggleFullScreen);
    bindCommandToButton(UI.addSlideButton, () => Command.addSlide({ type: "primary", name: "x" }));
    bindCommandToButton(UI.addInvertedSlideButton, () => Command.addSlide({ type: "invert", name: "1/x" }));
    bindCommandToButton(UI.addCursorButton, () => Command.addCursor());
    bindCommandToButton(UI.addSiDigitLaneButton, Command.addSiDigitLane);
    bindCommandToButton(UI.addEnDigitLaneButton, Command.addEnDigitLane);
    bindCommandToButton(UI.addJaDigitLaneButton, Command.addJaDigitLane);
    bindCommandToButton(UI.addSquaredLaneButton, () => Command.addLane({ type: "power", exponent: 2, name: "x^2" }));
    bindCommandToButton(UI.addCubedLaneButton, () => Command.addLane({ type: "power", exponent: 3, name: "x^3" }));
    bindCommandToButton(UI.addSquareRootLaneButton, () => Command.addLane({ type: "root", exponent: 2, name: "√x" }));
    bindCommandToButton(UI.addCubeRootLaneButton, () => Command.addLane({ type: "root", exponent: 3, name: "∛x" }));
    bindCommandToButton(UI.addExponentialLaneButton, () => Command.addLane({ type: "exponential", base: "e", name: "e^x" }));
    bindCommandToButton(UI.addExponential2LaneButton, () => Command.addLane({ type: "exponential", base: 2, name: "2^x" }));
    bindCommandToButton(UI.addExponential10LaneButton, () => Command.addLane({ type: "exponential", base: 10, name: "10^x" }));
    bindCommandToButton(UI.addLogarithmicLaneButton, () => Command.addLane({ type: "logarithmic", base: "e", name: "ln(x)" }));
    bindCommandToButton(UI.addLogarithmic2LaneButton, () => Command.addLane({ type: "logarithmic", base: 2, name: "log2(x)" }));
    bindCommandToButton(UI.addLogarithmic10LaneButton, () => Command.addLane({ type: "logarithmic", base: 10, name: "log10(x)" }));
    bindCommandToButton(UI.addSineLaneButton, () => Command.addLane({ type: "sine", name: "sin(x)" }));
    bindCommandToButton(UI.addCosineLaneButton, () => Command.addLane({ type: "cosine", name: "cos(x)" }));
    bindCommandToButton(UI.addTangentLaneButton, () => Command.addLane({ type: "tangent", name: "tan(x)" }));
    bindCommandToButton(UI.addSecantLaneButton, () => Command.addLane({ type: "secant", name: "sec(x)" }));
    bindCommandToButton(UI.addCosecantLaneButton, () => Command.addLane({ type: "cosecant", name: "csc(x)" }));
    bindCommandToButton(UI.addCotangentLaneButton, () => Command.addLane({ type: "cotangent", name: "cot(x)" }));
    bindCommandToButton(UI.addArcsineLaneButton, () => Command.addLane({ type: "arcsine", name: "arcsin(x)" }));
    bindCommandToButton(UI.addArccosineLaneButton, () => Command.addLane({ type: "arccosine", name: "arccos(x)" }));
    bindCommandToButton(UI.addArctangentLaneButton, () => Command.addLane({ type: "arctangent", name: "arctan(x)" }));
    bindCommandToButton(UI.addArcsecantLaneButton, () => Command.addLane({ type: "arcsecant", name: "arcsec(x)" }));
    bindCommandToButton(UI.addArccosecantLaneButton, () => Command.addLane({ type: "arccosecant", name: "arccsc(x)" }));
    bindCommandToButton(UI.addArccotangentLaneButton, () => Command.addLane({ type: "arccotangent", name: "arccot(x)" }));
    bindCommandToButton(UI.addPrimeNumbersLaneButton, () => Command.addLane({ type: "prime", name: "Prime Numbers" }));
    bindCommandToButton(UI.addPrimeDecompositionLaneButton, () => Command.addLane({ type: "prime-decomposition", name: "Prime Decomposition", withoutLabel: true }));
    bindCommandToButton(UI.addSizeLaneButton, Command.addSizeLane);
    bindCommandToButton(UI.addAreaLaneButton, Command.addAreaLane);
    bindCommandToButton(UI.addVolumeLaneButton, Command.addVolumeLane);
    bindCommandToButton(UI.addMassLaneButton, Command.addMassLane);
    bindCommandToButton(UI.addTimeLaneButton, Command.addTimeLane);
    bindCommandToButton(UI.addSpeedLaneButton, Command.addSpeedLane);
    bindCommandToButton(UI.addEnergyLaneButton, Command.addEnergyLane);
    bindCommandToButton(UI.addTemperatureLaneButton, Command.addTemperatureLane);
    bindCommandToButton(UI.addCountingLaneButton, Command.addCountingLane);
    bindCommandToButton(UI.addSoundFrequencyLaneButton, Command.addSoundFrequencyLane);
    bindCommandToButton(UI.addEmwWavelengthLaneButton, Command.addEmwWavelengthLane);
    bindCommandToButton(UI.addEmwFrequencyLaneButton, Command.addEmwFrequencyLane);
    bindCommandToButton(UI.addEmwEnergyLaneButton, Command.addEmwEnergyLane);
    bindCommandToButton(UI.addHistoryLaneButton, Command.addHistoryLane);
    bindCommandToButton(UI.SavePanel.saveAsSvgImageButton, Command.saveAsSvgImage);
    bindCommandToButton(UI.SavePanel.saveAsPngImageButton, Command.saveAsPngImage);
    bindCommandToButton(UI.SavePanel.copyAsPngButton, Command.copyAsPngImage);
    bindCommandToButton(UI.SavePanel.copyAsUrlButton, Command.copyAsUrl);
    UI.SettingsPanel.languageSelect.addEventListener("change", () => Command.updateLanguage());
    UI.SettingsPanel.themeSelect.addEventListener("change", () => Command.updateTheme());
    UI.SettingsPanel.threeDigitSeparatorSelect.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.exponentFormatSelect.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.exponentMultipleOfThreeCheckbox.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.approximateInfinitySmallAsZeroCheckbox.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.approximateSymbolSelect.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.rangeSymbolSelect.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.orSymbolSelect.addEventListener("change", () => Render.markDirty());
    UI.SettingsPanel.cursorSelect.addEventListener("change", () => Render.markDirty("CURSOR_GARBAGE_COLLECTOR", Render.RenderItemId.AllItems));
    UI.SettingsPanel.horizontalRulesSelect.addEventListener("change", () => Render.markDirty("HORIZONTAL_RULES"));
    Command.updateViewModeRoundBar();
    Command.updateViewScaleRoundBar();
    Command.updateViewLockRoundBar();
    updateFullscreenRoundBar();
    shiftSlide("NOSNAP", Model.getRootSlide(), Model.getCursorPosition(View.data) -(window.innerHeight /2));
};
