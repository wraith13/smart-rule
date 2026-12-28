import * as Locale from "./locale";
import * as Type from "./type";
import * as Calculation from "./calculation";
import * as Model from "./model";
import * as UI from "./ui";
import * as Theme from "./theme";
import * as Render from "./render";
import * as DOCUMENT from "./document";
import * as SVG from "./svg";
import * as Comparer from "./comparer";
import config from "@resource/config.json";
export let scale = 1.0;
export let LaneWidths: number[] = [];
export const cursorLaneWidth = config.render.ruler.handleRadius *2;
export const setLaneWidth = (laneIndex: number, width: number): void =>
{
    if (LaneWidths[laneIndex] !== width)
    {
        LaneWidths[laneIndex] = width;
        Render.markDirty(Render.RenderItemId.Size);
    }
};
export const isShowCursor = (): boolean =>
    "none" !== UI.SettingsPanel.cursorSelect.value;
export const renderer = (model: Type.Model, view: Type.View, dirty: Set<string>, timeLimit?: number, options?: Type.RenderingOptions) =>
{
    if (0 < dirty.size)
    {
        if (dirty.has(Render.RenderItemId.AllItems))
        {
            Render.resetDirty(Render.RenderItemId.AllItems);
            // dirty.add("DEFINES"); こいつは初回だけで良いのでここでは登録しない。 / EN: This is only necessary for the first time, so do not register it here.
            // dirty.add("BACKGROUND"); Render.RenderItemId.Size 内でセットされる。
            // for (let i = 0; i < Model.data.slides.length; ++i)
            // {
            //     dirty.add(`SLIDE:${i}`);
            // }
            dirty.add("LANE_GARBAGE_COLLECTOR");
            for (let i = 0; i < Model.getAllLaneCount(); ++i)
            {
                dirty.add(`LANE:${i}`);
            }
            // dirty.add("CURSOR_GARBAGE_COLLECTOR");
            dirty.add(Render.RenderItemId.Size);
            // dirty.add("HORIZONTAL_RULES"); Render.RenderItemId.Size 内でセットされる。
            // dirty.add("CURSOR_LANE"); Render.RenderItemId.Size 内でセットされる。
            // dirty.add("CURSOR_LINE"); "CURSOR_LANE" 内でセットされる。
            // dirty.add("CURSOR_HANDLE"); "CURSOR_LANE" 内でセットされる。
            dirty.add(Render.RenderItemId.Popup);
        }
        if (dirty.has("LANE_GARBAGE_COLLECTOR"))
        {
            // レーンのレンダリングより必ず先に処理しておく必要がある。 / EN: This needs to be processed before rendering the lane.
            garbageCollectLanes(view);
            dirty.delete("LANE_GARBAGE_COLLECTOR");
        }
        if (dirty.has("CURSOR_GARBAGE_COLLECTOR"))
        {
            if (getCursorLayer())
            {
                garbageCollectCursors(view);
            }
            dirty.delete("CURSOR_GARBAGE_COLLECTOR");
        }
        for(const i of dirty)
        {
            switch(i)
            {
            case Render.RenderItemId.Size:
                resize();
                break;
            case "DEFINES":
                drawGradientDefines(model, view);
                break;
            case "BACKGROUND":
                const rulerBackgroundRect = SVG.makeSure
                (
                    UI.rulerSvg,
                    {
                        tag: "rect",
                        class: "ruler-background",
                    }
                );
                SVG.setAttributes
                (
                    rulerBackgroundRect,
                    {
                        x: 0,
                        y: 0,
                        // width: Model.getAllLaneCount() *config.render.ruler.laneWidth -Model.data.offset.x,
                        width: Math.min(document.body.clientWidth, getRulerWidth()),
                        height: UI.rulerSvg.viewBox.baseVal.height,
                        fill: Theme.resolve(config.render.ruler.laneBackgroundColor),
                    }
                );
                const cursorLaneBackgroundRect = SVG.makeSure
                (
                    UI.cursorLaneSvg,
                    {
                        tag: "rect",
                        class: "cursor-lane-background",
                    }
                );
                SVG.setAttributes
                (
                    cursorLaneBackgroundRect,
                    {
                        x: 0,
                        y: 0,
                        width: getCursorLaneWidth(),
                        height: UI.cursorLaneSvg.viewBox.baseVal.height,
                        fill: Theme.resolve(config.render.ruler.laneBackgroundColor),
                    }
                );
                break;
            // case "CURSOR_LINE":
            //     drawCursorLine(model, view, 0, options);
            //     break;
            case "LAYERS":
                makeSureAreaLayer();
                makeSureHorizontalRulesLayer();
                makeSureHorizontalRulesAreaLayer();
                makeSureHorizontalRulesTickLayer();
                makeSureCursorLayer();
                makeSureTickLayer();
                makeSureLabelLayer();
                break;
            case Render.RenderItemId.Popup:
                drawPopup(view);
                break;
            case "HORIZONTAL_RULES":
                drawHorizontalRulesLayer(view);
                break;
            case "CURSOR_LANE":
                if (isShowCursor())
                {
                    const { slide, lane } = Model.getSlideAndLane(0);
                    drawCursorLane(view, slide, lane);
                    if (Model.data.cursor.length < makeSureCursorLayer().children.length)
                    {
                        dirty.add("CURSOR_GARBAGE_COLLECTOR");
                    }
                    for (let i = 0; i < Model.data.cursor.length; ++i)
                    {
                        Render.markDirty(`CURSOR_LINE:${i}`);
                        Render.markDirty(`CURSOR_HANDLE:${i}`);
                    }
                }
                break;
            default:
                if (i.startsWith("LANE:"))
                {
                    const laneIndex = Number.parseInt(i.substring("LANE:".length));
                    const { slide, lane } = Model.getSlideAndLane(laneIndex);
                    if (undefined !== lane)
                    {
                        drawLane(view, slide, lane);
                    }
                    else
                    {
                        console.warn(`🦋 FIXME: Lane not found for dirty item: ${i}`);
                    }
                }
                else
                if (i.startsWith("CURSOR_LINE:"))
                {
                    if (isShowCursor())
                    {
                        const cursorIndex = Number.parseInt(i.substring("CURSOR_LINE:".length));
                        if (undefined !== cursorIndex && cursorIndex < Model.data.cursor.length)
                        {
                            drawCursorLine(model, view, cursorIndex, options);
                        }
                        else
                        {
                            console.warn(`🦋 FIXME: Cursor not found for dirty item: ${i}`);
                        }
                    }
                }
                else
                if (i.startsWith("CURSOR_HANDLE:"))
                {
                    if (isShowCursor())
                    {
                        const cursorIndex = Number.parseInt(i.substring("CURSOR_HANDLE:".length));
                        if (undefined !== cursorIndex && cursorIndex < Model.data.cursor.length)
                        {
                            drawCursorHandle(model, view, cursorIndex, options);
                        }
                        else
                        {
                            console.warn(`🦋 FIXME: Cursor not found for dirty item: ${i}`);
                        }
                    }
                }
                else
                {
                    console.warn(`🦋 FIXME: Unknown dirty item: ${i}`);
                }
                break;
            }
            Render.resetDirty(i);
            if (undefined !== timeLimit && timeLimit < performance.now())
            {
                break;
            }
        }
    }
};
export const makeSureAreaLayer = () => SVG.makeSure
(
    UI.rulerSvg,
    {
        tag: "g",
        class: "area-layer",
    }
);

export const makeSureHorizontalRulesLayer = () => SVG.makeSure
(
    UI.rulerSvg,
    {
        tag: "g",
        class: "horizontal-rules-layer",
    }
);
export const makeSureHorizontalRulesAreaLayer = () => SVG.makeSure
(
    makeSureHorizontalRulesLayer(),
    {
        tag: "g",
        class: "horizontal-rules-area-layer",
    }
);
export const makeSureHorizontalRulesTickLayer = () => SVG.makeSure
(
    makeSureHorizontalRulesLayer(),
    {
        tag: "g",
        class: "horizontal-rules-tick-layer",
    }
);
export const cursorLayerSource = { tag: "g", class: "cursor-line-layer", } as const;
export const getCursorLayer = () => SVG.get(UI.rulerSvg, cursorLayerSource);
export const makeSureCursorLayer = () => SVG.makeSure(UI.rulerSvg, cursorLayerSource);
export const makeSureTickLayer = () => SVG.makeSure
(
    UI.rulerSvg,
    {
        tag: "g",
        class: "tick-layer",
    }
);
export const makeSureLabelLayer = () => SVG.makeSure
(
    UI.rulerSvg,
    {
        tag: "g",
        class: "label-layer",
    }
);
export const getLaneIndexFromPosition = (position: number): number | null =>
{
    let accumulatedWidth = 0;
    for(let i = 0; i < LaneWidths.length; ++i)
    {
        accumulatedWidth += LaneWidths[i];
        if (position < accumulatedWidth)
        {
            return i;
        }
    }
    return null;
};
export const drawGradientDefines = (_model: Type.Model, _view: Type.View) =>
{
    const defs = SVG.makeSure
    (
        UI.rulerSvg,
        {
            tag: "defs",
        }
    );
    const overlayBackgroundColor = Theme.resolve(config.render.ruler.laneBackgroundColor);
    makeVerticalGradient(defs, "overlay-top-gradient", makeStops({ "0%": 1, "100%": 0 }, overlayBackgroundColor));
    makeVerticalGradient(defs, "overlay-bottom-gradient", makeStops({ "0%": 0, "100%": 1 }, overlayBackgroundColor));
    makeVerticalGradient(defs, "overlay-center-gradient", makeStops({ "0%": 0, "50%": 1, "100%": 0 }, overlayBackgroundColor));
    makeVerticalGradient(defs, "overlay-edges-gradient", makeStops({ "0%": 1, "50%": 0, "100%": 1 }, overlayBackgroundColor));
    makeVerticalGradient(defs, "top-minus-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.minusAreaColor));
    makeVerticalGradient(defs, "bottom-minus-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.minusAreaColor));
    makeVerticalGradient(defs, "top-min-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.minAreaColor));
    makeVerticalGradient(defs, "bottom-min-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.minAreaColor));
    makeVerticalGradient(defs, "top-max-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.maxAreaColor));
    makeVerticalGradient(defs, "bottom-max-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.maxAreaColor));
    makeVerticalGradient(defs, "top-dense-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.denseAreaColor));
    makeVerticalGradient(defs, "bottom-dense-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.denseAreaColor));
    makeVerticalGradient(defs, "top-sparse-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.sparseAreaColor));
    makeVerticalGradient(defs, "bottom-sparse-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.sparseAreaColor));
    makeVerticalGradient(defs, "top-nan-gradient", makeStops({ "0%": 1, "100%": 0 }, config.render.ruler.nanAreaColor));
    makeVerticalGradient(defs, "bottom-nan-gradient", makeStops({ "0%": 0, "100%": 1 }, config.render.ruler.nanAreaColor));
};
export const makeLinerGradient = (defs: SVGDefsElement, id: string, line: { x1: string, y1: string, x2: string, y2: string }, stops: { offset: string, color: string, opacity: number }[]): SVGLinearGradientElement =>
{
    const gradient = SVG.makeSure
    (
        defs,
        {
            tag: "linearGradient",
            id: id,
            x1: line.x1,
            y1: line.y1,
            x2: line.x2,
            y2: line.y2,
        }
    );
    for(const stop of stops)
    {
        SVG.makeSure
        (
            gradient,
            {
                tag: "stop",
                offset: stop.offset,
                "stop-color": stop.color,
                "stop-opacity": stop.opacity,
            }
        );
    }
    return gradient;
};
export const makeVerticalGradient = (defs: SVGDefsElement, id: string, stops: { offset: string, color: string, opacity: number }[]): SVGLinearGradientElement =>
    makeLinerGradient(defs, id, { x1: "0%", y1: "0%", x2: "0%", y2: "100%" }, stops);
export const makeStops = (stops: { [offset: string]: number }, color: string): { offset: string, color: string, opacity: number }[] =>
    Object.entries(stops).map(([offset, opacity]) => ({ offset, color, opacity }));
export const makeSureSlide = (slideIndex: number): SVGGElement => SVG.makeSure
(
    UI.rulerSvg,
    {
        tag: "g",
        class: "slide-group",
        "data-slide-index": slideIndex,
    }
);
// export const drawSlide = (view: Type.View, slide: Type.SlideUnit): void =>
// {
//     const slideIndex = Model.getSlideIndex(slide);
//     const group = makeSureSlide(slideIndex);
//     group.innerHTML = "";
//     for(const lane of slide.lanes)
//     {
//         drawLane(view, slide, lane);
//     }
// };
export const getLeftOfLane = (laneIndex: number): number =>
    LaneWidths.slice(0, laneIndex).reduce((a, b) => a + b, 0) -Model.data.offset.x;
export const getLeftOfCursorLane = (cursorIndex: number): number =>
    (cursorIndex *2 *config.render.ruler.handleRadius) -Model.data.offset.x;
export const drawLeveledText = (label: SVGTextElement, text: string, option: { dx: number; } = { dx: 0, }) =>
{
    let currentDx = option.dx;
    let currentDy = 0;
    const leveledText = Render.parseLeveledText(text);
    if (leveledText.length <= 1 && label.childNodes.length <= 0)
    {
        label.textContent = text;
    }
    else
    {
        for(const i of leveledText)
        {
            const baseDy = i.level *-4.5;
            const dx = currentDx;
            const dy = baseDy - currentDy;
            const tspan = SVG.make
            ({
                tag: "tspan",
                class: `leveled-text-${Render.getLevelName(i)}`,
                dx,
                dy,
                "font-size": Render.isRegularSizeText(i) ?
                    config.render.font.size.regular:
                    config.render.font.size.mini,
                textContent: i.text,
            });
            label.appendChild(tspan);
            currentDx = 0;
            currentDy += dy;
        }
    }
    return { currentDy, }
}
export const drawLane = (view: Type.View, slide: Type.SlideUnit, lane: Type.Lane): void =>
{
    // const slideIndex = Model.getSlideIndex(slide);
    // const group: SVGGElement = makeSureSlide(slideIndex);
    const isLastLane = lane === slide.lanes[slide.lanes.length -1];
    const laneIndex = Model.getLaneIndex(lane);
    const left = getLeftOfLane(laneIndex);
    const width = config.render.ruler.laneWidth;
    setLaneWidth(laneIndex, width);
    // const laneBackground = SVG.makeSure
    // (
    //     group,
    //     {
    //         tag: "rect",
    //         class: "lane-background",
    //         "data-lane-index": laneIndex,
    //     },
    //     {
    //         x: left,
    //         y: 0,
    //         width: width,
    //         height: group.ownerSVGElement!.viewBox.baseVal.height,
    //         fill: Theme.resolve(config.render.ruler.laneBackgroundColor),
    //     }
    // );
    const areaGroup = SVG.makeSure
    (
        makeSureAreaLayer(),
        {
            tag: "g",
            class: "area-group",
            "data-lane-index": laneIndex,
        }
    );
    const tickGroup = SVG.makeSure
    (
        makeSureTickLayer(),
        {
            tag: "g",
            class: "tick-group",
            "data-lane-index": laneIndex,
        }
    );
    const labelGroup = SVG.makeSure
    (
        makeSureLabelLayer(),
        {
            tag: "g",
            class: "label-group",
            "data-lane-index": laneIndex,
            events:
            {
                click: () => Render.newPopup({ popupType: "lane-property", child: null, laneIndex, }),
            }
        }
    );
    SVG.makeSure
    (
        labelGroup,
        {
            tag: "rect",
            class: "lane-label-background",
            "data-lane-index": laneIndex,
        },
        {
            x: left + 8,
            y: 8,
            rx: 8,
            ry: 8,
            width: width - 16,
            height: 24,
            fill: Theme.resolve(config.render.ruler.laneLabelBackgroundColor),
        }
    );
    SVG.makeSure
    (
        labelGroup,
        {
            tag: "text",
            class: "lane-label",
            "data-lane-index": laneIndex,
        },
        {
            x: left + 16,
            y: 26,
            fill: Theme.resolve(config.render.ruler.foregroundColor),
            "font-size": config.render.font.size.large,
            textContent: Model.makeLaneName(lane),
        }
    );
    const unitLabelGroup = SVG.makeSure
    (
        makeSureLabelLayer(),
        {
            tag: "g",
            class: "unit-label-group",
            "data-lane-index": laneIndex,
            style: "cursor: pointer;",
            events:
            {
                click: () => Render.newPopup({ popupType: "lane-unit", child: null, laneIndex, }),
            }
        }
    );
    const unitLabelBackground = SVG.makeSure
    (
        unitLabelGroup,
        {
            tag: "rect",
            class: "lane-unit-label-background",
            "data-lane-index": laneIndex,
        }
    );
    const unitLabel = SVG.makeSure
    (
        unitLabelGroup,
        {
            tag: "text",
            class: "lane-unit-label",
            "data-lane-index": laneIndex,
        }
    );
    if (undefined !== lane.unit)
    {
        SVG.setAttributes
        (
            unitLabelGroup,
            {
                visibility: "visible",
            }
        );
        SVG.setAttributes
        (
            unitLabelBackground,
            {
                // visibility: "visible",
                x: left + 8,
                y: 36,
                rx: 8,
                ry: 8,
                width: width - 16,
                height: 20,
                fill: Theme.resolve(config.render.ruler.laneLabelBackgroundColor),
            }
        );
        SVG.setAttributes
        (
            unitLabel,
            {
                // visibility: "visible",
                x: left + 16,
                y: 50,
                fill: Theme.resolve(config.render.ruler.foregroundColor),
                "font-size": config.render.font.size.regular,
                // textContent: `${Locale.map("Unit")}${Locale.map("lang-colon-suffix")} ${Model.makeConstantStandardTickUnit(lane.unit)}`,
            }
        );
        unitLabel.innerHTML = "";
        drawLeveledText(unitLabel, `${Locale.map("Unit")}${Locale.map("lang-colon-suffix")} ${Model.makeConstantStandardTickUnit(lane.unit)}`);
    }
    else
    {
        SVG.setAttributes
        (
            unitLabelGroup,
            {
                visibility: "hidden",
            }
        );
        // SVG.setAttributes
        // (
        //     unitLabelBackground,
        //     {
        //         visibility: "hidden",
        //     }
        // );
        // SVG.setAttributes
        // (
        //     unitLabel,
        //     {
        //         visibility: "hidden",
        //     }
        // );
    }
    const separator = isLastLane ?
        config.render.ruler.slideSeparator:
        config.render.ruler.laneSeparator;
    SVG.makeSure
    (
        makeSureTickLayer(),
        {
            tag: "line",
            class: "lane-separator",
            "data-lane-index": laneIndex,
        },
        {
            x1: left + width,
            y1: 0,
            x2: left + width,
            y2: makeSureTickLayer().ownerSVGElement!.viewBox.baseVal.height,
            stroke: Theme.resolve(separator.color),
            "stroke-width": separator.width,
        }
    );
    areaGroup.innerHTML = "";
    tickGroup.innerHTML = "";
    const content = Model.designTicks(slide, view, lane, Model.makePositionTickWindowFromWindow());
    drawAreas(view, areaGroup, tickGroup, slide, lane, content.areas);
    drawTicks(view, tickGroup, slide, lane, { ticks: calculateMinimumFractionDigits(content.ticks), areas: content.areas, });
};
export const getHorizontalRulesLaneIndex = (): number =>
    parseInt(UI.SettingsPanel.horizontalRulesSelect.value);
export const drawHorizontalRulesAreas = (view: Type.View, slide: Type.SlideUnit, lane: Type.Lane, areas: Type.LaneContent["areas"]): void =>
{
    const layer = makeSureHorizontalRulesAreaLayer();
    layer.style.opacity = Theme.resolve(config.render.ruler.horizontalRules.areasOpacity).toString();
    const width = layer.ownerSVGElement!.viewBox.baseVal.width;
    const isInvert = Model.isInvertedLane(lane);
    for(const area of areas)
    {
        const lowerPosition = undefined === area.lowerBound ?
            (( ! isInvert) ? 0: layer.ownerSVGElement!.viewBox.baseVal.height):
            Model.getPositionAt(slide, lane, area.lowerBound, view);
        const upperPosition = undefined === area.upperBound ?
            (( ! isInvert) ? layer.ownerSVGElement!.viewBox.baseVal.height: 0):
            Model.getPositionAt(slide, lane, area.upperBound, view);
        const y = Math.max(0, ( ! isInvert) ? lowerPosition: upperPosition);
        const height = Math.min
        (
            layer.ownerSVGElement!.viewBox.baseVal.height -y,
            ( ! isInvert) ? upperPosition -y: lowerPosition -y
        );
        if (0 < height)
        {
            if (undefined !== area.lowerBound && undefined !== area.upperBound)
            {
                layer.appendChild
                (
                    SVG.make
                    ({
                        tag: "rect",
                        class: "area",
                        x: 0,
                        y: y,
                        width,
                        height,
                        fill: getAreaFill(isInvert, area),
                    })
                );
                if ("none" !== (area.overlay ?? "none"))
                {
                    layer.appendChild
                    (
                        SVG.make
                        ({
                            tag: "rect",
                            class: "area",
                            x: 0,
                            y: y,
                            width,
                            height,
                            fill: `url(#overlay-${area.overlay}-gradient)`,
                        })
                    );
                }
            }
            const hasDetails = 0 < (area.details ?? []).length;
            if (hasDetails)
            {
                drawHorizontalRulesAreas(view, slide, lane, area.details!);
            }
        }
    }
};
export const drawHorizontalRulesTicks = (view: Type.View, slide: Type.SlideUnit, lane: Type.Lane, content: Type.LaneContent): void =>
{
    const layer = makeSureHorizontalRulesTickLayer();
    layer.style.opacity = Theme.resolve(config.render.ruler.horizontalRules.ticksOpacity).toString();
    const isPrimaryLane = Model.isPrimaryLane(lane);
    for(const tick of content.ticks)
    {
        if (isShowLabel(tick))
        {
            const value = Type.getTickValue(tick);
            const position = Model.getPositionAt(slide, lane, tick.value, view);
            if (0 <= position && position <= layer.ownerSVGElement!.viewBox.baseVal.height && "none" !== tick.type)
            {
                const valueString = Calculation.complexNumberToString(value);
                const isPrimaryTick = isPrimaryLane && 1 === value;
                const tickTrait = config.render.ruler.tick[tick.type];
                const color = Theme.resolve
                (
                    tick.color ??
                    (isPrimaryTick ? config.render.ruler.primaryTickColor: tickTrait.color)
                );
                layer.appendChild
                (
                    SVG.make
                    ({
                        tag: "line",
                        class: `tick tick-${tick.type}`,
                        x1: 0,
                        y1: position,
                        x2: layer.ownerSVGElement!.viewBox.baseVal.width,
                        y2: position,
                        // stroke: tickTrait.color,
                        stroke: color,
                        "stroke-width": tickTrait.width,
                        "data-tick-value": valueString,
                        ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                        ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                    })
                );
            }
        }
    }
};
export const drawHorizontalRulesLayer = (view: Type.View): void =>
{
    const areaLayer = makeSureHorizontalRulesAreaLayer();
    areaLayer.innerHTML = "";
    const tickLayer = makeSureHorizontalRulesTickLayer();
    tickLayer.innerHTML = "";
    const laneIndex = getHorizontalRulesLaneIndex();
    if (0 <= laneIndex && laneIndex < Model.getAllLaneCount())
    {
        const { slide, lane } = Model.getSlideAndLane(laneIndex);
        const content = Model.designTicks(slide, view, lane, Model.makePositionTickWindowFromWindow());
        drawHorizontalRulesAreas(view, slide, lane, content.areas);
        drawHorizontalRulesTicks(view, slide, lane, content);
    }
};
export const drawCursorLaneArea = (view: Type.View, group: SVGGElement, slide: Type.SlideUnit, lane: Type.Lane, areas: Type.Area[]): void =>
{
    const left = 0; //getLeftOfCursorLane(0);
    const width = cursorLaneWidth *Model.data.cursor.length;
    const isInvert = Model.isInvertedLane(lane);
    for(const area of areas)
    {
        const lowerPosition = undefined === area.lowerBound ?
            (( ! isInvert) ? 0: group.ownerSVGElement!.viewBox.baseVal.height):
            Model.getPositionAt(slide, lane, area.lowerBound, view);
        const upperPosition = undefined === area.upperBound ?
            (( ! isInvert) ? group.ownerSVGElement!.viewBox.baseVal.height: 0):
            Model.getPositionAt(slide, lane, area.upperBound, view);
        const y = Math.max(0, ( ! isInvert) ? lowerPosition: upperPosition);
        const height = Math.min
        (
            group.ownerSVGElement!.viewBox.baseVal.height -y,
            ( ! isInvert) ? upperPosition -y: lowerPosition -y
        );
        if (0 < height)
        {
            group.appendChild
            (
                SVG.make
                ({
                    tag: "rect",
                    class: "area",
                    x: left,
                    y: y,
                    width,
                    height,
                    fill: getAreaFill(isInvert, area),
                })
            );
            // if ("none" !== (area.overlay ?? "none"))
            // {
            //     group.appendChild
            //     (
            //         SVG.make
            //         ({
            //             tag: "rect",
            //             class: "area",
            //             x: left,
            //             y: y,
            //             width,
            //             height,
            //             fill: `url(#overlay-${area.overlay}-gradient)`,
            //         })
            //     );
            // }
        }
    }
};
export const drawCursorLaneTicks = (view: Type.View, group: SVGGElement, slide: Type.SlideUnit, lane: Type.Lane, content: Type.LaneContent): void =>
{
    for(let cursorIndex = 0; cursorIndex < Model.data.cursor.length; ++cursorIndex)
    {
        const isPrimaryLane = Model.isPrimaryLane(lane);
        const width = cursorLaneWidth;
        const left = getLeftOfCursorLane(cursorIndex);
        const right = left + width;
        for(const tick of content.ticks)
        {
            const value = Type.getTickValue(tick);
            const position = Model.getPositionAt(slide, lane, tick.value, view);
            if (0 <= position && position <= group.ownerSVGElement!.viewBox.baseVal.height && "none" !== tick.type)
            {
                const valueString = Calculation.complexNumberToString(value);
                const isPrimaryTick = isPrimaryLane && 1 === value;
                const tickTrait = config.render.ruler.tick[tick.type];
                const color = Theme.resolve
                (
                    tick.color ??
                    (isPrimaryTick ? config.render.ruler.primaryTickColor: tickTrait.color)
                );
                const drawLeftTick = true;
                const drawRightTick = true;
                if (drawLeftTick)
                {
                    group.appendChild
                    (
                        SVG.make
                        ({
                            tag: "line",
                            class: `tick tick-${tick.type}`,
                            x1: left,
                            y1: position,
                            x2: left + tickTrait.length,
                            y2: position,
                            // stroke: tickTrait.color,
                            stroke: color,
                            "stroke-width": tickTrait.width,
                            "data-tick-value": valueString,
                            ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                            ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                        })
                    );
                }
                if (drawRightTick)
                {
                    group.appendChild
                    (
                        SVG.make
                        ({
                            tag: "line",
                            class: `tick tick-${tick.type}`,
                            x1: right,
                            y1: position,
                            x2: right - tickTrait.length,
                            y2: position,
                            // stroke: tickTrait.color,
                            stroke: color,
                            "stroke-width": tickTrait.width,
                            "data-tick-value": valueString,
                            ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                            ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                        })
                    );
                }
            }
        }
    }
};
export const drawCursorLane = (view: Type.View, slide: Type.SlideUnit, lane: Type.Lane): void =>
{
    const group = SVG.makeSure
    (
        UI.cursorLaneSvg,
        {
            tag: "g",
            class: "cursor-lane",
        }
    );
    //const laneIndex = Model.getAllLaneCount();
    const width = cursorLaneWidth;
    const tickGroup = SVG.makeSure
    (
        group,
        {
            tag: "g",
            class: "cursor-tick-group",
            // "data-lane-index": laneIndex,
        }
    );
    for(let cursorIndex = 0; cursorIndex < Model.data.cursor.length; ++cursorIndex)
    {
        // const isLastLane = cursorIndex === Model.data.cursor.length -1;
        // const separator = isLastLane ?
        //     config.render.ruler.slideSeparator:
        //     config.render.ruler.laneSeparator;
        const separator = config.render.ruler.cursorLaneSeparator;
        const left = getLeftOfCursorLane(cursorIndex);
        SVG.makeSure
        (
            group,
            {
                tag: "line",
                class: "cursor-lane-separator",
                "data-cursor-index": cursorIndex,
            },
            {
                x1: left + width,
                y1: 0,
                x2: left + width,
                y2: group.ownerSVGElement!.viewBox.baseVal.height,
                stroke: Theme.resolve(separator.color),
                "stroke-width": separator.width,
            }
        );
    }
    tickGroup.innerHTML = "";
    const content = Model.designTicks(slide, view, lane, Model.makePositionTickWindowFromWindow());
    drawCursorLaneArea(view, tickGroup, slide, lane, content.areas);
    drawCursorLaneTicks(view, tickGroup, slide, lane, { ticks: calculateMinimumFractionDigits(content.ticks), areas: content.areas, });
};
export const getAreaFill = (isInverted: boolean, area: Type.Area): string =>
{
    const direction = (( ! isInverted) ? (undefined === area.lowerBound): (undefined === area.upperBound)) ?
        "top": "bottom";
    switch(area.fill)
    {
    case "$MINUS":
        return `url(#${direction}-minus-gradient)`;
    case "$MIN":
        return `url(#${direction}-min-gradient)`;
    case "$MAX":
        return `url(#${direction}-max-gradient)`;
    case "$DENSE":
        return `url(#${direction}-dense-gradient)`;
    case "$SPARSE":
        return `url(#${direction}-sparse-gradient)`;
    case "$NAN":
        return `url(#${direction}-nan-gradient)`;
    default:
        return area.fill;
    }
};
export const drawAreas = (view: Type.View, areaGroup: SVGGElement, tickGroup: SVGGElement, slide: Type.SlideUnit, lane: Type.Lane, areas: Type.Area[], indent: number = 0): void =>
{
    const indentUnit = 20;
    const laneIndex = Model.getLaneIndex(lane);
    const left = getLeftOfLane(laneIndex) +indent;
    const width = config.render.ruler.laneWidth -indent;
    const isInvert = Model.isInvertedLane(lane);
    for(const area of areas)
    {
        const lowerPosition = undefined === area.lowerBound ?
            (( ! isInvert) ? 0: areaGroup.ownerSVGElement!.viewBox.baseVal.height):
            Model.getPositionAt(slide, lane, area.lowerBound, view);
        const upperPosition = undefined === area.upperBound ?
            (( ! isInvert) ? areaGroup.ownerSVGElement!.viewBox.baseVal.height: 0):
            Model.getPositionAt(slide, lane, area.upperBound, view);
        const y = Math.max(0, ( ! isInvert) ? lowerPosition: upperPosition);
        const height = Math.min
        (
            areaGroup.ownerSVGElement!.viewBox.baseVal.height -y,
            ( ! isInvert) ? upperPosition -y: lowerPosition -y
        );
        if (0 < height)
        {
            const hasDetails = 0 < (area.details ?? []).length;
            if (hasDetails)
            {
                const width = indentUnit;
                areaGroup.appendChild
                (
                    SVG.make
                    ({
                        tag: "rect",
                        class: "area",
                        x: left,
                        y: y,
                        width,
                        height,
                        fill: getAreaFill(isInvert, area),
                    })
                );
                if ("none" !== (area.overlay ?? "none"))
                {
                    areaGroup.appendChild
                    (
                        SVG.make
                        ({
                            tag: "rect",
                            class: "area",
                            x: left,
                            y: y,
                            width,
                            height,
                            fill: `url(#overlay-${area.overlay}-gradient)`,
                        })
                    );
                }
                if (undefined !== area.label)
                {
                    if (undefined !== area.subLabel)
                    {
                        const label = SVG.make
                        ({
                            tag: "text",
                            class: "area-label",
                            x: left +16,
                            y: y +height -8,
                            transform: `rotate(-90, ${left +16}, ${y +height -8})`,
                            fill: Theme.resolve(config.render.ruler.paleForegroundColor),
                            "font-size": config.render.font.size.regular,
                            children: [
                                {
                                    tag: "tspan",
                                    fill: area.color ?? Theme.resolve(config.render.ruler.foregroundColor),
                                    "font-size": config.render.font.size.regular,
                                    textContent: Locale.resolve(area.label),
                                },
                                // {
                                //     tag: "tspan",
                                //     fill: Theme.resolve(config.render.ruler.paleForegroundColor),
                                //     "font-size": config.render.font.size.regular,
                                //     dx: 8,
                                //     textContent: Locale.resolve(area.subLabel),
                                // }
                            ]
                        });
                        tickGroup.appendChild(label);
                        drawLeveledText(label, "( " +Locale.resolve(area.subLabel) +" )", { dx: 8, });
                    }
                    else
                    {
                        tickGroup.appendChild
                        (
                            SVG.make
                            ({
                                tag: "text",
                                class: "area-label",
                                x: left +16,
                                y: y +height -8,
                                transform: `rotate(-90, ${left +16}, ${y +height -8})`,
                                fill: area.color ?? Theme.resolve(config.render.ruler.foregroundColor),
                                "font-size": config.render.font.size.regular,
                                textContent: Locale.resolve(area.label),
                            })
                        );
                    }
                }
                drawAreas(view, areaGroup, tickGroup, slide, lane, area.details!, indent +indentUnit);
            }
            else
            {
                areaGroup.appendChild
                (
                    SVG.make
                    ({
                        tag: "rect",
                        class: "area",
                        x: left,
                        y: y,
                        width,
                        height,
                        fill: getAreaFill(isInvert, area),
                    })
                );
                if ("none" !== (area.overlay ?? "none"))
                {
                    areaGroup.appendChild
                    (
                        SVG.make
                        ({
                            tag: "rect",
                            class: "area",
                            x: left,
                            y: y,
                            width,
                            height,
                            fill: `url(#overlay-${area.overlay}-gradient)`,
                        })
                    );
                }
                if (undefined !== area.label)
                {
                    if (undefined !== area.subLabel)
                    {
                        tickGroup.appendChild
                        (
                            SVG.make
                            ({
                                tag: "text",
                                class: "area-label",
                                x: left + 8,
                                y: y +(height /2) +4 -8,
                                fill: area.color ?? Theme.resolve(config.render.ruler.foregroundColor),
                                "font-size": config.render.font.size.regular,
                                textContent: Locale.resolve(area.label),
                            })
                        );
                        const subLabel = SVG.make
                        ({
                            tag: "text",
                            class: "area-label",
                            x: left + 8,
                            y: y +(height /2) +4 +8,
                            fill: Theme.resolve(config.render.ruler.paleForegroundColor),
                            "font-size": config.render.font.size.regular,
                        });
                        tickGroup.appendChild(subLabel);
                        drawLeveledText(subLabel, "( " +Locale.resolve(area.subLabel) +" )");
                    }
                    else
                    {
                        tickGroup.appendChild
                        (
                            SVG.make
                            ({
                                tag: "text",
                                class: "area-label",
                                x: left + 8,
                                y: y +(height /2) +4,
                                fill: area.color ?? Theme.resolve(config.render.ruler.foregroundColor),
                                "font-size": config.render.font.size.regular,
                                textContent: Locale.resolve(area.label),
                            })
                        );
                    }
                }
            }
        }
    }
}
export const makeNumberLabelPart = (tick: Type.Tick, rawValue: number): string =>
{
    const { minimumFractionDigits } = tick;
    const value = Math.abs(rawValue);
    const sign = 0 <= rawValue ? "": "-";
    switch(true)
    {
    case 0 === value:
        return sign +Calculation.getNamedNumberLabel(value, undefined, { maximumFractionDigits: Math.max(13, minimumFractionDigits ?? 13), minimumFractionDigits, });
    case value < 0.000000000001 || 10000000000000 <= value:
        return sign +Calculation.getNamedNumberLabel(value, undefined, { notation: "scientific", minimumSignificantDigits: 11, maximumSignificantDigits: 11, minimumFractionDigits, });
        // return Number.getNamedNumberLabel(value, undefined, { notation: "compact", compactDisplay: "long" });
    default:
        return sign +Calculation.getNamedNumberLabel(value, undefined, { maximumFractionDigits: Math.max(13, minimumFractionDigits ?? 13), minimumFractionDigits, });
        // return Number.getNamedNumberLabel(value, undefined, { notation: "compact", compactDisplay: "long" });
    }
};
export const makeNumberLabel = (tick: Type.Tick): string =>
{
    const { label } = tick;
    if (undefined !== label)
    {
        return Locale.resolve(label);
    }
    else
    {
        const imaginaryUnitSymbol = "𝑖";
        const unit = undefined === tick.unit ? "": ` ${tick.unit}`;
        const value = Type.getTickValue(tick);
        const realValue = Calculation.getRealPart(value);
        const imaginaryValue = Calculation.getImaginaryPart(value);
        const realPart = 0 !== realValue || 0 === imaginaryValue ? makeNumberLabelPart(tick, realValue): "";
        const imaginaryPart = 0 !== imaginaryValue ? makeNumberLabelPart(tick, imaginaryValue) + imaginaryUnitSymbol: "";
        const joint = "" !== realPart && "" !== imaginaryPart && ! imaginaryPart.startsWith("-") ? "+": "";
        return `${realPart}${joint}${imaginaryPart}${unit}`;
    }
};
export const makeShortNumberLabel = (value: number): string =>
{
    switch(true)
    {
    case value < 0.001 || 1000 <= value:
        return Calculation.getNamedNumberLabel(value, undefined, { notation: "scientific", minimumSignificantDigits: 4, maximumSignificantDigits: 4, });
        // return Number.getNamedNumberLabel(value, undefined, { notation: "compact", compactDisplay: "long" });
    default:
        return Calculation.getNamedNumberLabel(value, undefined, { maximumFractionDigits: 3, });
        // return Number.getNamedNumberLabel(value, undefined, { notation: "compact", compactDisplay: "long" });
    }
};
export const getFractionDigitsFromUnit = (unit: Calculation.NumberOrComplex): number | undefined =>
{
    const abs = Calculation.absComplexNumber(unit);
    if (0 < abs)
    {
        const log10 = Math.log10(abs);
        if (0 <= log10)
        {
            return undefined;
        }
        else
        {
            // 本来は Math.round はなく Math.ceil でないといけないが計算誤差により log10 がわずかに大きくなってしまう場合があるため、Math.round を使用する
            //return Math.round(-log10);
            // 計算誤差により log10 がわずかに大きくなってしまう場合があるため、補正の為に 0.001 を引いてから Math.ceil を使用する
            return Math.ceil(-log10 -0.001);
        }
    }
    return undefined;
};
export const isShowLabel = (tick: Type.Tick): boolean =>
    tick.isShowLabel ?? ("long" === tick.type);
export const calculateMinimumFractionDigits = (ticks: Type.Tick[]): Type.Tick[] =>
{
    // const numericTicks = (ticks.filter(i => "number" === typeof i.value && undefined === i.label) as (Type.Tick & { value: number })[])
    const numericTicks = ticks.filter(i => undefined === i.label)
        .filter(i => isShowLabel(i))
        .sort(Comparer.make(i => i.value as number));
    if (1 < numericTicks.length)
    {
        numericTicks[0].minimumFractionDigits = getFractionDigitsFromUnit(Calculation.subtractComplexNumbers(Type.getTickValue(numericTicks[1]), Type.getTickValue(numericTicks[0])));
        const lastIndex = numericTicks.length -1;
        numericTicks[lastIndex].minimumFractionDigits = getFractionDigitsFromUnit(Calculation.subtractComplexNumbers(Type.getTickValue(numericTicks[lastIndex]), Type.getTickValue(numericTicks[lastIndex -1])));
    }
    for(var i = 1; i < numericTicks.length -1; ++i)
    {
        numericTicks[i].minimumFractionDigits = getFractionDigitsFromUnit
        (
            Math.max
            (
                Calculation.absComplexNumber(Calculation.subtractComplexNumbers(Type.getTickValue(numericTicks[i]), Type.getTickValue(numericTicks[i -1]))),
                Calculation.absComplexNumber(Calculation.subtractComplexNumbers(Type.getTickValue(numericTicks[i +1]), Type.getTickValue(numericTicks[i])))
            )
        );
    }
    for(const tick of numericTicks)
    {
        const selfMinimumFractionDigits = getFractionDigitsFromUnit(Type.getTickValue(tick));
        if (undefined !== selfMinimumFractionDigits)
        {
            tick.minimumFractionDigits = Math.max
            (
                selfMinimumFractionDigits,
                tick.minimumFractionDigits ?? selfMinimumFractionDigits
            );
        }
        // if (undefined !== tick.minimumFractionDigits)
        // {
        //     const value = Calculation.roundE(Type.getTickValue(tick), -tick.minimumFractionDigits);
        //     switch(true)
        //     {
        //     case "number" === typeof tick.value:
        //         tick.value = value;
        //         break;
        //     case "number" !== typeof tick.value:
        //         tick.value.value = value;
        //         break;
        //     default:
        //         console.warn(`🦋 FIXME: calculateMinimumFractionDigits: Unknown tick value type: ${tick.value}`);
        //         break;
        //     }
        // }
    }
    return ticks;
};
export const drawTicks = (view: Type.View, group: SVGGElement, slide: Type.SlideUnit, lane: Type.Lane, content: Type.LaneContent): void =>
{
    const isConstantTable = "constant" === lane.type;
    const isPrimaryLane = Model.isPrimaryLane(lane);
    const laneIndex = Model.getLaneIndex(lane);
    const laneContext = Model.getLaneContext(lane);
    const isRootSlide = Model.isRootSlide(Model.getSlideFromLane(lane));
    const width = config.render.ruler.laneWidth;;
    const left = getLeftOfLane(laneIndex);
    const right = left + width;
    for(const tick of content.ticks)
    {
        const value = Type.getTickValue(tick);
        const position = Model.getPositionAt(slide, lane, tick.value, view);
        if (0 <= position && position <= group.ownerSVGElement!.viewBox.baseVal.height && "none" !== tick.type)
        {
            const valueString = Calculation.complexNumberToString(value);
            const isPrimaryTick = isPrimaryLane && 1 === value;
            const tickTrait = config.render.ruler.tick[tick.type];
            const color = Theme.resolve
            (
                tick.color ??
                (isPrimaryTick ? config.render.ruler.primaryTickColor: tickTrait.color)
            );
            const hasDataArea = Model.hasDataArea(content.areas);
            const drawLeftTick = ! isRootSlide && ("left-end" === laneContext || "center" === laneContext || "single" === laneContext) && ! hasDataArea;
            const drawRightTick = isRootSlide || "right-end" === laneContext || "single" === laneContext || hasDataArea;
            if (drawLeftTick)
            {
                group.appendChild
                (
                    SVG.make
                    ({
                        tag: "line",
                        class: `tick tick-${tick.type}`,
                        x1: left,
                        y1: position,
                        x2: left + tickTrait.length,
                        y2: position,
                        // stroke: tickTrait.color,
                        stroke: color,
                        "stroke-width": tickTrait.width,
                        "data-tick-value": valueString,
                        ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                        ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                    })
                );
            }
            if (drawRightTick)
            {
                group.appendChild
                (
                    SVG.make
                    ({
                        tag: "line",
                        class: `tick tick-${tick.type}`,
                        x1: right,
                        y1: position,
                        x2: right - tickTrait.length,
                        y2: position,
                        // stroke: tickTrait.color,
                        stroke: color,
                        "stroke-width": tickTrait.width,
                        "data-tick-value": valueString,
                        ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                        ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                    })
                );
            }
            if (isShowLabel(tick))
            {
                const tickTrait = config.render.ruler.tick["long"];
                const drawLabelDirection =
                    ! drawLeftTick ? "right" :
                    ! drawRightTick ? "left" :
                    "number" === typeof value && value < 1 ? "left" : "right";
                const x = "left" === drawLabelDirection ?
                    // left + tickTrait.length + 4:
                    left + tickTrait.length + 8:
                    right - tickTrait.length - 4;
                const y = position + 4;
                const text = SVG.make
                ({
                    tag: "text",
                    class: "tick-label",
                    x: x,
                    y: y,
                    //fill: tickTrait.color,
                    transform: isConstantTable ? `rotate(-45 ${x} ${y})` : undefined,
                    fill: color,
                    "font-size": config.render.font.size.regular,
                    "text-anchor": "left" === drawLabelDirection ? "start" : "end",
                    "data-tick-value": valueString,
                    ...(tick.unit ? { "data-tick-unit": tick.unit } : {}),
                    ...(tick.label ? { "data-tick-label": Locale.resolve(tick.label) } : {}),
                });
                group.appendChild(text);
                const { currentDy } = drawLeveledText(text, makeNumberLabel(tick));
                if (tick.behindTickCount && 0 < tick.behindTickCount)
                {
                    text.appendChild
                    (
                        SVG.make
                        ({
                            tag: "tspan",
                            class: "tick-label behind-tick-count",
                            fill: "#888888",
                            dy: -currentDy,
                            "font-size": config.render.font.size.small,
                            textContent: ` (+${tick.behindTickCount})`,
                        })
                    );
                }
            }
        }
    }
};
export const garbageCollectLanes = (_view: Type.View): void =>
{
    const slideGroups = UI.rulerSvg.querySelectorAll<SVGGElement>(".slide-group");
    let isStartRemove = false;
    for(const slideGroup of Array.from(slideGroups))
    {
        const slideIndex = Number.parseInt(slideGroup.dataset.slideIndex!);
        if (isStartRemove || undefined === Model.data.slides[slideIndex])
        {
            slideGroup.remove();
        }
        else
        {
            for(const i of Array.from(slideGroup.children))
            {
                const laneIndex = i.getAttribute("data-lane-index");
                if (null !== laneIndex)
                {
                    if (isStartRemove)
                    {
                        i.remove();
                    }
                    else
                    {
                        const { slide, lane } = Model.getSlideAndLane(Number.parseInt(laneIndex));
                        if (undefined === lane || slide !== Model.data.slides[slideIndex])
                        {
                            i.remove();
                            isStartRemove = true;
                        }
                    }
                }
            }
        }
    }
};
export const garbageCollectCursors = (_view: Type.View): void =>
{
    makeSureCursorLayer().innerHTML = "";
};
const cursorProperties: { anchorDragStartY: number, initialDraggingAnchorPosition: number | undefined,}[] = [];
// let anchorDragStartY = 0;
// let initialDraggingAnchorPosition: number | undefined = undefined;
const makeSureCursorProperties = (cursorIndex: number) =>
{
    while(cursorProperties.length <= cursorIndex)
    {
        cursorProperties.push({ anchorDragStartY: 0, initialDraggingAnchorPosition: undefined, });
    }
    return cursorProperties[cursorIndex];
};
export type SnapPositionEvent = KeyboardEvent | PointerEvent | WheelEvent | TouchEvent | MouseEvent | "NOSNAP";
export const getReferenceLaneIndexFromEvent = (event: SnapPositionEvent): number | null =>
{
    if ("NOSNAP" !== event && "clientX" in event)
    {
        return getLaneIndexFromPosition(event.clientX +Model.data.offset.x);
    }
    else
    {
        return null;
    }
};
export const regulateReferencePositions = (referencePositions: number[]): number[] =>
    Array.from(new Set(referencePositions))
    .sort(Comparer.make<number>(a => a));
export const snapPosition = (position: number, referencePositions: number[]): number =>
{
    let result = position;
    let minDistance = Calculation.MAX_VALUE;
    for(const targetPosition of referencePositions)
    {
        const distance = Math.abs(position - targetPosition);
        if (distance < minDistance)
        {
            minDistance = distance;
            result = targetPosition;
        }
    }
    return result;
};
export const nextPosition = (position: number, referencePositions: number[], direction: "PREVIOUS" | "NEXT"): number =>
{
    let result = position;
    let minDistance = Calculation.MAX_VALUE;
    for(const targetPosition of referencePositions)
    {
        const distance = direction === "PREVIOUS" ? position - targetPosition : targetPosition - position;
        if (0 < distance && distance < minDistance)
        {
            minDistance = distance;
            result = targetPosition;
        }
    }
    return result;
};
export const getAreaPositions = (slide: Type.SlideUnit, lane: Type.Lane, view: Type.View, areas: Type.Area[]): number[] =>
{
    const positions: number[] = [];
    for(const area of areas)
    {
        if (undefined !== area.lowerBound)
        {
            const lowerPosition = Model.getPositionAt(slide, lane, area.lowerBound, view);
            positions.push(lowerPosition);
        }
        if (undefined !== area.upperBound)
        {
            const upperPosition = Model.getPositionAt(slide, lane, area.upperBound, view);
            positions.push(upperPosition);
        }
        if (0 < (area.details ?? []).length)
        {
            positions.push(...getAreaPositions(slide, lane, view, area.details!));
        }
    }
    return positions;
};
export const snapVerticalPosition = (event: SnapPositionEvent, view: Type.View, position: number, referenceLaneIndex?: number): number =>
{
    if ("NOSNAP" !== event && ! event.shiftKey)
    {
        const laneIndex = referenceLaneIndex ?? getReferenceLaneIndexFromEvent(event) ?? 0;
        const { slide, lane } = Model.getSlideAndLane(laneIndex);
        const tickWindow = Model.makePositionTickWindowFromPositionAndWidth(position, 32);
        const content = Model.designTicks(slide, view, lane, tickWindow);
        const tickPositions = content.ticks.map(i => Model.getPositionAt(slide, lane, i.value, view));
        tickPositions.push(...getAreaPositions(slide, lane, view, content.areas));
        tickPositions.push(Model.getCursorPosition(view));
        console.log(`snapVerticalPosition.self.content.areas: ${content.areas.length}`);
        if ("number" === typeof referenceLaneIndex)
        {
            const selfLaneIndex = referenceLaneIndex +1;
            if (selfLaneIndex < Model.getAllLaneCount())
            {
                const { slide: selfSlide, lane: selfLane } = Model.getSlideAndLane(selfLaneIndex);
                const currentPosition = Model.getPositionAt(slide, lane, selfSlide.anchor, view);
                const delta = position - currentPosition;
                const oppositePosition = Model.getPositionAt(slide, lane, 1, view);
                const tickWindow = Model.makePositionTickWindowFromPositionAndWidth(oppositePosition -delta, 32);
                const content = Model.designTicks(selfSlide, view, selfLane, tickWindow);
                tickPositions.push
                (
                    ...content.ticks
                        .map(i => Model.getPositionAt(selfSlide, selfLane, i.value, view))
                        .map(i => currentPosition +(oppositePosition -i))
                );
                // これはあってもいいけど、多分、機能する事がない。
                // content.areas.forEach
                // (
                //     area =>
                //     {
                //         if (undefined !== area.lowerBound)
                //         {
                //             const lowerPosition = Model.getPositionAt(selfSlide, selfLane, area.lowerBound, view);
                //             tickPositions.push(currentPosition +(oppositePosition -lowerPosition));
                //         }
                //         if (undefined !== area.upperBound)
                //         {
                //             const upperPosition = Model.getPositionAt(selfSlide, selfLane, area.upperBound, view);
                //             tickPositions.push(currentPosition +(oppositePosition -upperPosition));
                //         }
                //     }
                // );
            }
        }
        return snapPosition(position, regulateReferencePositions(tickPositions));
    }
    else
    {
        return position;
    }
};
export const snapHorizontalPosition = (event: SnapPositionEvent, position: number): number =>
{
    if ("NOSNAP" !== event && ! event.shiftKey)
    {
        const referencePositions = [];
        referencePositions.push(0);
        const max = Math.max(0, getRulerWidth() - (window.innerWidth -(UI.rulerNewSlidePanel.clientWidth +UI.rulerHelpPanel.clientWidth)));
        if (0 < max)
        {
            let accumulatedWidth = 0;
            for(const laneWidth of LaneWidths)
            {
                // for(var i = 0; i < 3; ++i)
                // {
                //     accumulatedWidth += laneWidth /4;
                //     if (accumulatedWidth < max)
                //     {
                //         referencePositions.push(accumulatedWidth);
                //     }
                // }
                accumulatedWidth += laneWidth;
                if (accumulatedWidth < max)
                {
                    referencePositions.push(accumulatedWidth);
                }
                else
                {
                    break
                }
            }
            referencePositions.push(max);
        }
        return snapPosition(position, referencePositions);
    }
    else
    {
        return position;
    }
}
export const slideCursor = (model: Type.Model, view: Type.View, cursorIndex: number, event: PointerEvent | WheelEvent, position: number): number =>
{
    const { slide, lane } = Model.getRootSlideAndRootLane();
    const minPosition = Model.getPositionAt(slide, lane, Calculation.MIN_VALUE, view) ?? -Calculation.MAX_VALUE;
    const maxPosition = Model.getPositionAt(slide, lane, Calculation.MAX_VALUE, view) ?? Calculation.MAX_VALUE;
    const snappedPosition = snapVerticalPosition(event, view, position);
    const resultPosition = Math.min(maxPosition, Math.max(minPosition, snappedPosition));
    model.cursor[cursorIndex] = Calculation.nanToNull(Calculation.getNumberOrNaN(Model.getValueAt(slide, lane, resultPosition, view)?.value)) ?? model.cursor[cursorIndex];
    Render.markDirty(`CURSOR_LINE:${cursorIndex}`);
    Render.markDirty(`CURSOR_HANDLE:${cursorIndex}`);
    return snappedPosition -position;
};
export const getCursorColor = (cursorIndex: number): string =>
{
    const color = config.render.ruler.cursorColors[cursorIndex % config.render.ruler.cursorColors.length];
    return Theme.resolve(color);
};
export const drawCursorLine = (model: Type.Model, view: Type.View, cursorIndex: number, options?: Type.RenderingOptions): void =>
{
    const { slide, lane } = Model.getRootSlideAndRootLane();
    const rulerSvgWidth = UI.rulerSvg.viewBox.baseVal.width;
    const cursorLaneWidth = getCursorLaneWidth();
    const color = getCursorColor(cursorIndex);
    const rulerGroup = makeSureCursorLayer();
    const cursorLaneGroup = SVG.makeSure
    (
        UI.cursorLaneSvg,
        {
            tag: "g",
            class: "cursor-line-layer",
        }
    );
    const lineOnRuler = SVG.makeSure
    (
        rulerGroup,
        {
            tag: "line",
            class: "cursor-line",
            "data-cursor-index": cursorIndex,
        }
    );
    const lineOnCursorLane = SVG.makeSure
    (
        cursorLaneGroup,
        {
            tag: "line",
            class: "cursor-line",
            "data-cursor-index": cursorIndex,
        }
    );
    const position = Model.getPositionAt(slide, lane, model.cursor[cursorIndex], view);
    if (0 <= position && position <= UI.rulerSvg.viewBox.baseVal.height && false !== options?.showCursor)
    {
        //const color = "red";
        SVG.setAttributes
        (
            lineOnRuler,
            {
                visibility: "visible",
                x1: 0,
                y1: position,
                x2: rulerSvgWidth,
                y2: position,
                stroke: color,
                "stroke-width": config.render.ruler.cursorWidth,
            }
        );
        SVG.setAttributes
        (
            lineOnCursorLane,
            {
                visibility: "visible",
                x1: 0,
                y1: position,
                x2: cursorLaneWidth,
                y2: position,
                stroke: color,
                "stroke-width": config.render.ruler.cursorWidth,
            }
        );
    }
    else
    {
        SVG.setAttributes
        (
            lineOnRuler,
            {
                visibility: "hidden",
            }
        );
        SVG.setAttributes
        (
            lineOnCursorLane,
            {
                visibility: "hidden",
            }
        );
    }
};
export const drawCursorHandle = (model: Type.Model, view: Type.View, cursorIndex: number, options?: Type.RenderingOptions): void =>
{
    const { slide, lane } = Model.getRootSlideAndRootLane();
    const svg = UI.cursorLaneSvg;
    const color = getCursorColor(cursorIndex);
    const handleRadius = config.render.ruler.handleRadius;
    const handleCenterX = ((isFoldedCursorLane() ? 0: cursorIndex) *cursorLaneWidth) +handleRadius;
    const handlePeakX = isFoldedCursorLane() ? (handleCenterX -handleRadius +(cursorLaneWidth *((cursorIndex +1) /(model.cursor.length +1)))): handleCenterX;
    const properties = makeSureCursorProperties(cursorIndex);
    const events: SVG.Events =
    {
        pointermove:
        {
            listener: event =>
            {
                if (undefined !== properties.initialDraggingAnchorPosition)
                {
                    event.stopPropagation();
                    const deltaY = event.clientY - properties.anchorDragStartY;
                    slideCursor(model, view, cursorIndex, event, properties.initialDraggingAnchorPosition + deltaY);
                }
            },
            options:
            {
                passive: false,
            }
        },
        pointerup:
        {
            listener: event =>
            {
                if (undefined !== properties.initialDraggingAnchorPosition)
                {
                    event.stopPropagation();
                    const deltaY = event.clientY - properties.anchorDragStartY;
                    slideCursor(model, view, cursorIndex, event, properties.initialDraggingAnchorPosition + deltaY);
                }
                DOCUMENT.removeEvents(events);
                SVG.setAttribute(UI.cursorLaneSvg, "pointer-events", "none");
            },
            options:
            {
                passive: false,
            }
        },
        pointercancel:
        {
            listener: event =>
            {
                if (undefined !== properties.initialDraggingAnchorPosition)
                {
                    event.stopPropagation();
                    const position = properties.initialDraggingAnchorPosition;
                    model.cursor[cursorIndex] = Calculation.nanToNull(Calculation.getNumberOrNaN(Model.getValueAt(slide, lane, position, view)?.value)) ?? model.cursor[cursorIndex];
                    properties.initialDraggingAnchorPosition = undefined;
                    Render.markDirty();
                }
                DOCUMENT.removeEvents(events);
                SVG.setAttribute(UI.cursorLaneSvg, "pointer-events", "none");
            },
            options:
            {
                passive: false,
            }
        },
    };
    const group = SVG.makeSure
    (
        svg,
        {
            tag: "g",
            class: "cursor-handle-group",
        }
    );
    const handle = SVG.makeSure
    (
        group,
        {
            // tag: "circle",
            tag: "polygon",
            class: "cursor-drag-handle",
            "data-cursor-index": cursorIndex,
            "pointer-events": "auto",
            events:
            {
                pointerdown:
                {
                    listener: event =>
                    {
                        properties.initialDraggingAnchorPosition = Model.getPositionAt(slide, lane, model.cursor[cursorIndex], view);
                        if (undefined !== properties.initialDraggingAnchorPosition)
                        {
                            event.preventDefault();
                            event.stopPropagation();
                            properties.anchorDragStartY = event.clientY;
                            DOCUMENT.addEvents(events);
                            SVG.setAttribute(UI.cursorLaneSvg, "pointer-events", "auto");
                        }
                    },
                    options:
                    {
                        passive: false,
                    }
                },
            },
        }
    );
    const position = Model.getPositionAt(slide, lane, model.cursor[cursorIndex], view);
    if (0 <= position && position <= UI.rulerSvg.viewBox.baseVal.height && false !== options?.showCursor)
    {
        //const color = "red";
        SVG.setAttributes
        (
            handle,
            {
                // cx: visibleSvgWidth -handleRadius,
                // cy: position,
                // r: handleRadius,
                points: `${handleCenterX -handleRadius},${position} ${handlePeakX},${position -handleRadius} ${handleCenterX +handleRadius},${position} ${handlePeakX},${position +handleRadius}`,
                fill: color,
            }
        );
    }
    else
    {
        if (position < 0)
        {
            SVG.setAttributes
            (
                handle,
                {
                    // cx: visibleSvgWidth -handleRadius,
                    // cy: 0,
                    // r: handleRadius,
                    points: `${handleCenterX -handleRadius},0 ${handleCenterX +handleRadius},0 ${handlePeakX},${handleRadius}`,
                    fill: color,
                }
            );
        }
        else
        {
            SVG.setAttributes
            (
                handle,
                {
                    // cx: visibleSvgWidth -handleRadius,
                    // cy: svg.viewBox.baseVal.height,
                    // r: handleRadius,
                    points: `${handleCenterX -handleRadius},${svg.viewBox.baseVal.height} ${handleCenterX +handleRadius},${svg.viewBox.baseVal.height} ${handlePeakX},${svg.viewBox.baseVal.height -handleRadius}`,
                    fill: color,
                }
            );
        }
    }
};
export const drawPopup = (view: Type.View, popup: Type.ViewPopup | null = null): void =>
{
    console.warn(`🦋 drawPopup: ${popup?.popupType ?? "null"}`);
    if (null === popup)
    {
        const popups = UI.cursorLaneSvg.querySelectorAll<SVGElement>(".popup");
        for(const popup of Array.from(popups))
        {
            popup.remove();
        }
        if (null !== view.popup)
        {
            drawPopup(view, view.popup);
        }
        else
        {
            UI.popupSvg.innerHTML = "";
        }
    }
    else
    {
        switch(popup.popupType)
        {
        case "lane-property":
            drawLanePropertyPopup(view, popup as Type.LanePropertyPopup);
            break;
        case "lane-unit":
            drawLaneUnitPopup(view, popup as Type.LaneUnitPopup);
            break;
        default:
            console.warn(`🦋 Unknown popup type: ${(popup as any).popupType}`);
            break;
        }
    }
};
export const drawLanePropertyPopup = (_view: Type.View, _popup: Type.LanePropertyPopup): void =>
{
    console.warn("🦋 drawLanePropertyPopup is not implemented yet.");
};
export const drawLaneUnitPopup = (_view: Type.View, popup: Type.LaneUnitPopup): void =>
{
    console.warn("🚀 drawLaneUnitPopup is not implemented yet.");
    const laneIndex = popup.laneIndex;
    const lane = Model.getLane(laneIndex);
    const left = getLeftOfLane(laneIndex);
    const width = config.render.ruler.laneWidth;
    const unitlist = Model.getUnitList(lane).sort(Comparer.make(i => i.value));
    console.log(`🦋 drawLaneUnitPopup: laneIndex=${laneIndex}, unitlist=${JSON.stringify(unitlist)}`);
    const unitPopupGroup = SVG.makeSure
    (
        UI.popupSvg,
        {
            tag: "g",
            class: "lane-unit-popup popup",
            "data-lane-index": laneIndex,
        }
    );
    SVG.makeSure
    (
        unitPopupGroup,
        {
            tag: "rect",
            class: "lane-unit-popup-background popup",
            "data-lane-index": laneIndex,
            x: left + 8,
            y: 36,
            rx: 8,
            ry: 8,
            width: width - 16 +90,
            height: 20 * unitlist.length,
            fill: Theme.resolve(config.render.ruler.popupBackgroundColor),
            events:
            {
                click: () => Render.newPopup({ popupType: "lane-unit", child: null, laneIndex, }),
            }
        }
    );
    for(const [index, unit] of unitlist.entries())
    {
        const unitItemGroup = SVG.makeSure
        (
            unitPopupGroup,
            {
                tag: "g",
                class: "lane-unit-popup-unit-group popup",
                "data-lane-index": laneIndex,
                "data-unit-index": index,
                fill: "transparent",
                events:
                {
                    mouseenter: () =>
                    {
                        unitBackground.setAttribute("fill", Theme.resolve(config.render.ruler.hoverBackgroundColor));
                    },
                    mouseleave: () =>
                    {
                        unitBackground.setAttribute("fill", "transparent");
                    },
                    click: () =>
                    {
                        Model.updateConstantLaneUnit(lane, unit, unit.value);
                        Render.markDirty(`LANE:${laneIndex}`);
                    },
                }
            }
        );
        const unitBackground = SVG.makeSure
        (
            unitItemGroup,
            {
                tag: "rect",
                class: "lane-unit-popup-unit-background popup",
                "data-lane-index": laneIndex,
                "data-unit-index": index,
                x: left + 8,
                y: 36 + 20 * index,
                rx: 8,
                ry: 8,
                width: width - 16 +90,
                height: 20,
                // fill: Theme.resolve(config.render.ruler.laneLabelBackgroundColor),
            }
        );
        const unitLabel = SVG.makeSure
        (
            unitItemGroup,
            {
                tag: "text",
                class: "lane-unit-popup-unit-label popup",
                "data-lane-index": laneIndex,
                "data-unit-index": index,
                x: left + 16,
                y: 36 + 20 * index +14,
                rx: 8,
                ry: 8,
                width: width - 16,
                height: 20,
                fill: Theme.resolve(config.render.ruler.foregroundColor),
                "font-size": config.render.font.size.regular,
            }
        );
        drawLeveledText(unitLabel, `${Model.makeConstantStandardTickUnit(unit)}`);
        const unitValueLabel = SVG.makeSure
        (
            unitItemGroup,
            {
                tag: "text",
                class: "lane-unit-popup-unit-label popup",
                "data-lane-index": laneIndex,
                "data-unit-index": index,
                x: left -16 +width +90,
                y: 36 + 20 * index +14,
                rx: 8,
                ry: 8,
                width: width - 16 +90,
                height: 20,
                fill: Theme.resolve(config.render.ruler.foregroundColor),
                "font-size": config.render.font.size.regular,
                "text-anchor": "end",
            }
        );
        drawLeveledText(unitValueLabel, ` = ${makeShortNumberLabel(unit.value)} ${lane.unit?.symbol ?? Locale.resolve(lane.unit?.label) ?? ""}`);
    }
};
export const resize = () =>
{
    const laneIndex = Model.getAllLaneCount();
    const left = getLeftOfLane(laneIndex) + getCursorLaneWidth();
    UI.rulerNewSlidePanel.style.left = `${left}px`;
    UI.rulerHelpPanel.style.left = `${UI.rulerNewSlidePanel.clientWidth +left}px`;
    const width = Math.min(document.body.clientWidth, getRulerWidth() -Model.data.offset.x);
    SVG.setAttributes
    (
        UI.rulerSvg,
        {
            width: width,
            height: document.body.clientHeight,
            viewBox: `0 0 ${width} ${document.body.clientHeight}`,
        }
    );
    SVG.setAttributes
    (
        UI.cursorLaneSvg,
        {
            width: getCursorLaneWidth(),
            height: document.body.clientHeight,
            viewBox: `0 0 ${getCursorLaneWidth()} ${document.body.clientHeight}`,
        }
    );
    UI.cursorLaneSvg.style.left = `${width}px`;
    Render.markDirty("BACKGROUND");
    Render.markDirty("HORIZONTAL_RULES");
    Render.markDirty("CURSOR_LANE");
};
export const isFoldedCursorLane = (): boolean =>
    "individual" !== UI.SettingsPanel.cursorSelect.value;
export const getCursorLaneLength = (): number =>
{
    switch(UI.SettingsPanel.cursorSelect.value)
    {
    case "none":
        return 0;
    case "compact":
        return 1;
    default:
        return Model.data.cursor.length;
    }
};
export const getCursorLaneWidth = (): number =>
    cursorLaneWidth *getCursorLaneLength();
export const getRulerWidth = (): number =>
    LaneWidths.reduce((a, b) => a + b, 0);
export const initialize = (): void =>
{
    Render.markDirty("DEFINES");
    Render.markDirty("BACKGROUND");
    Render.markDirty("LAYERS");
    Render.markDirty(Render.RenderItemId.Size);
    // resize();
};
