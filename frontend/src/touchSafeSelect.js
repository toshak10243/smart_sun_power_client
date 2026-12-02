// MUI Select supports mouseup selection after opening on mousedown.
// Require a separate press on the option, regardless of opening-press duration.
export function installTouchSafeSelectGuard(doc = document) {
  let pressedOption = null;
  const optionFor = (target) => {
    const option = target?.closest?.('[role="option"]');
    return option?.closest?.('.MuiMenu-list[role="listbox"]') ? option : null;
  };
  const onDown = (event) => {
    pressedOption = event.button == null || event.button === 0
      ? optionFor(event.target) : null;
  };
  const onMouseUp = (event) => {
    const option = optionFor(event.target);
    if (option && option !== pressedOption) {
      // SelectInput calls option.click() here. Block before React handles it.
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const onClick = (event) => {
    const option = optionFor(event.target);
    // Keyboard/assistive activation has detail=0 and must continue to work.
    if (option && event.detail > 0 && option !== pressedOption) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    pressedOption = null;
  };
  const onCancel = () => { pressedOption = null; };
  const listeners = [
    ['pointerdown', onDown], ['mousedown', onDown],
    ['mouseup', onMouseUp], ['click', onClick],
    ['pointercancel', onCancel], ['keydown', onCancel],
  ];
  listeners.forEach(([type, handler]) => doc.addEventListener(type, handler, true));
  return () => listeners.forEach(([type, handler]) => doc.removeEventListener(type, handler, true));
}
