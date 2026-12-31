import { element } from "/element.js";

const acceptsAnything = () => true;

// A box of removable chips with a text input that autocompletes from `dictionary`.
// Edits `values` in place and calls `onChange`. New values join the dictionary for every other field.
// `accepts` limits what can be added, `compare` keeps chips in order, and `whenEmpty` refills an emptied field.
export function chipField({ values, dictionary, label, onChange, accepts = acceptsAnything, compare, whenEmpty = [] }) {
  const chips = element("span", { style: "display: contents" });
  const input = element("input", { ariaLabel: label, autocomplete: "off" });
  const suggestions = element("ul", { className: "suggestions", role: "listbox" });
  let options = [];
  let highlighted = 0;

  function optionsFor(text) {
    if (!text) return [];
    const available = dictionary.filter((value) => value.includes(text) && !values.includes(value));
    const startsWithText = (value) => Number(value.startsWith(text));
    const matches = available.sort((a, b) => startsWithText(b) - startsWithText(a) || a.localeCompare(b));
    const isNew = accepts(text) && !dictionary.includes(text) && !values.includes(text);
    return isNew ? [...matches, text] : matches;
  }

  function add(value) {
    values.push(value);
    if (compare) values.sort(compare);
    if (!dictionary.includes(value)) dictionary.push(value);
    input.value = "";
    refreshOptions();
    drawChips();
    onChange();
  }

  function remove(value) {
    values.splice(values.indexOf(value), 1);
    if (!values.length) values.push(...whenEmpty);
    drawChips();
    onChange();
  }

  function drawChips() {
    chips.replaceChildren(
      ...values.map((value) =>
        element("span", { className: "chip" }, value, element("button", { type: "button", ariaLabel: `Remove ${value}`, onclick: () => remove(value) }, "×"))
      )
    );
  }

  function refreshOptions() {
    options = optionsFor(input.value.trim().toLowerCase());
    highlighted = 0;
    drawSuggestions();
  }

  function drawSuggestions() {
    suggestions.replaceChildren(
      ...options.map((value, i) =>
        element(
          "li",
          { role: "option", ariaSelected: String(i === highlighted), onmousedown: (event) => { event.preventDefault(); add(value); } },
          dictionary.includes(value) ? value : `+ ${value}`
        )
      )
    );
  }

  function handleKey(event) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (event.key === "Escape") suggestions.replaceChildren();
    if (!options.length) return;
    if (step) {
      event.preventDefault();
      highlighted = (highlighted + step + options.length) % options.length;
      drawSuggestions();
    } else if (event.key === "Enter" || event.key === "Tab") {
      event.preventDefault();
      add(options[highlighted]);
    }
  }

  input.addEventListener("input", refreshOptions);
  input.addEventListener("focus", refreshOptions);
  input.addEventListener("keydown", handleKey);
  input.addEventListener("blur", () => suggestions.replaceChildren());
  input.addEventListener("change", (event) => event.stopPropagation()); // half-typed text isn't a chip yet

  drawChips();
  return element("div", { className: "chips", onclick: (event) => event.target === event.currentTarget && input.focus() }, chips, input, suggestions);
}
