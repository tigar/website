import { element } from "/element.js";

// A box of removable tag chips with a text input that autocompletes from `dictionary`.
// Edits `tags` in place and calls `onChange`. New tags join the dictionary for every other field.
export function tagField(tags, dictionary, onChange) {
  const chips = element("span", { style: "display: contents" });
  const input = element("input", { ariaLabel: "Add a tag", autocomplete: "off" });
  const suggestions = element("ul", { className: "suggestions", role: "listbox" });
  let options = [];
  let highlighted = 0;

  function optionsFor(text) {
    if (!text) return [];
    const available = dictionary.filter((tag) => tag.includes(text) && !tags.includes(tag));
    const startsWithText = (tag) => Number(tag.startsWith(text));
    const matches = available.sort((a, b) => startsWithText(b) - startsWithText(a) || a.localeCompare(b));
    const isNew = !dictionary.includes(text) && !tags.includes(text);
    return isNew ? [...matches, text] : matches;
  }

  function add(tag) {
    tags.push(tag);
    if (!dictionary.includes(tag)) dictionary.push(tag);
    input.value = "";
    refreshOptions();
    drawChips();
    onChange();
  }

  function remove(tag) {
    tags.splice(tags.indexOf(tag), 1);
    drawChips();
    onChange();
  }

  function drawChips() {
    chips.replaceChildren(
      ...tags.map((tag) =>
        element("span", { className: "chip" }, tag, element("button", { type: "button", ariaLabel: `Remove ${tag}`, onclick: () => remove(tag) }, "×"))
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
      ...options.map((tag, i) =>
        element(
          "li",
          { role: "option", ariaSelected: String(i === highlighted), onmousedown: (event) => { event.preventDefault(); add(tag); } },
          dictionary.includes(tag) ? tag : `+ ${tag}`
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
  input.addEventListener("change", (event) => event.stopPropagation()); // half-typed text isn't a tag yet

  drawChips();
  return element("div", { className: "tags", onclick: (event) => event.target === event.currentTarget && input.focus() }, chips, input, suggestions);
}
