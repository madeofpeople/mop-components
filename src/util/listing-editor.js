const { createContext, createElement: el, createPortal, useContext, useLayoutEffect, useMemo, useRef, useState } = window.wp.element;
const { InnerBlocks, useBlockProps } = window.wp.blockEditor;
const Targets = createContext(null);

export function ListingPreview({ block, clientId, attributes, areaName, template, legacyAttributes, invalidMessage }) {
    const ref = useRef(null);
    const [targets, setTargets] = useState({ heading: null, action: null });
    const savedBlock = window.wp.data.useSelect(
        (select) => select('core/block-editor').getBlock(clientId), [clientId]
    );
    const hasChildren = (savedBlock?.innerBlocks.length ?? 0) > 0;
    const [invalid] = useState(() => {
        if (!savedBlock) throw new Error('Listing editor block is unavailable.');
        return legacyAttributes.some((name) => Object.hasOwn(attributes, name))
        || (Object.hasOwn(savedBlock, 'originalContent') && (
            savedBlock.innerBlocks.length !== 2
            || savedBlock.innerBlocks[0]?.name !== 'core/heading'
            || savedBlock.innerBlocks[1]?.name !== areaName || savedBlock.innerBlocks[1]?.attributes.area !== 'action'
        ));
    });
    const shallowTemplate = useMemo(() => template.map(([name, attributes]) => [name, attributes]), [template]);
    useLayoutEffect(() => {
        if (invalid) return undefined;
        const update = () => {
            const heading = ref.current.querySelector('[data-editor-area="heading"]');
            const action = ref.current.querySelector('[data-editor-area="action"]');
            setTargets((previous) => previous.heading === heading && previous.action === action
                ? previous : { heading, action });
        };
        const observer = new MutationObserver(update);
        observer.observe(ref.current, { childList: true, subtree: true });
        update();
        return () => observer.disconnect();
    }, [invalid]);
    if (invalid) return el(window.wp.components.Notice, { status: 'error', isDismissible: false }, invalidMessage);
    return el(window.wp.element.Fragment, null,
        el('div', { ref }, el(window.wp.serverSideRender, {
            block, attributes: { ...attributes, _editorPreview: true },
        })),
        el(Targets.Provider, { value: targets }, targets.heading && createPortal(
            el(InnerBlocks, { template: hasChildren ? shallowTemplate : template, templateLock: 'all',
                allowedBlocks: ['core/heading', areaName] }), targets.heading))
    );
}

export function ListingArea({ attributes }) {
    const targets = useContext(Targets);
    const props = useBlockProps();
    const target = targets?.[attributes.area];
    if (!target) return null;
    return createPortal(el('div', props, el(InnerBlocks, {
        templateLock: false,
        allowedBlocks: ['core/buttons'],
        renderAppender: InnerBlocks.ButtonBlockAppender,
    })), target);
}

export function saveListing() {
    return el(InnerBlocks.Content);
}
