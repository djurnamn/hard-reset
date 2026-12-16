// The reset's guarantees, held against the compiled output.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import postcss, { type AtRule, type Rule } from "postcss";
import * as sass from "sass";
import typescript from "typescript";
import { describe, expect, test } from "vitest";

const css = readFileSync(resolve(__dirname, "../dist/reset.css"), "utf8");

function layerOf(rule: Rule): string | undefined {
  for (
    let parent = rule.parent;
    parent && parent.type !== "root";
    parent = parent.parent
  ) {
    if (parent.type === "atrule" && (parent as AtRule).name === "layer")
      return (parent as AtRule).params;
  }
  return undefined;
}

describe("the prebuilt stylesheet", () => {
  test("every rule sits in the reset layer", () => {
    const outside: string[] = [];
    postcss.parse(css).walkRules((rule) => {
      if (layerOf(rule) !== "reset") outside.push(rule.selector);
    });
    expect(outside).toEqual([]);
  });

  test("no !important: in the weakest layer it would outrank a consumer's own", () => {
    expect(css).not.toContain("!important");
  });

  test("no literal color: the reset states no palette", () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i);
  });

  test("outline, appearance and white-space are never reset", () => {
    const touched: string[] = [];
    postcss
      .parse(css)
      .walkDecls(/^(outline|appearance|white-space)$/, (declaration) =>
        touched.push(declaration.prop),
      );
    expect(touched).toEqual([]);
  });

  test("no display map: display is set only on replaced media", () => {
    const displays: string[] = [];
    postcss
      .parse(css)
      .walkDecls("display", (declaration) =>
        displays.push(...(declaration.parent as Rule).selectors),
      );
    expect(displays).toEqual(["img", "picture", "video", "canvas", "svg"]);
  });
});

// Each rule a browser default would otherwise survive past the universal
// rule, closed on purpose.
describe("the gaps the universal rule leaves", () => {
  const declarations = (selector: string) => {
    const found: Record<string, string> = {};
    postcss.parse(css).walkRules((rule) => {
      if (rule.selectors.includes(selector))
        rule.walkDecls(
          (declaration) => (found[declaration.prop] = declaration.value),
        );
    });
    return found;
  };

  test("the file input button takes the full universal list, in a rule of its own", () => {
    const own = declarations("::file-selector-button");
    const universal = declarations("*");
    expect(own).toEqual(universal);
  });

  test("and so does Safari's older name for it", () => {
    expect(declarations("::-webkit-file-upload-button")).toEqual(
      declarations("*"),
    );
  });

  test("the body is a viewport tall, in vh where dvh is unknown", () => {
    const heights: string[] = [];
    postcss
      .parse(css)
      .walkRules("body", (rule) =>
        rule.walkDecls("min-height", (declaration) =>
          heights.push(declaration.value),
        ),
      );
    expect(heights).toEqual(["100vh", "100dvh"]);
  });

  test("the placeholder takes the text color", () => {
    expect(declarations("::placeholder")).toEqual({
      color: "inherit",
      opacity: "1",
    });
  });

  test("a backdrop is clear", () => {
    expect(declarations("::backdrop")).toEqual({ background: "none" });
  });

  test("every open dialog is centered, modal or not", () => {
    expect(declarations("dialog")).toEqual({ margin: "auto" });
  });

  test("a recent selector stands in a rule of its own, so a browser that does not know it drops nothing else", () => {
    const shared: string[] = [];
    postcss.parse(css).walkRules((rule) => {
      if (
        rule.selectors.length > 1 &&
        rule.selectors.some((selector) =>
          /:popover-open|::file-selector-button|::-webkit-|::-moz-|::picker\(/.test(
            selector,
          ),
        )
      )
        shared.push(rule.selector);
    });
    expect(shared).toEqual([]);
  });

  test("a disabled control draws at full strength", () => {
    for (const control of ["button", "input", "select", "textarea"])
      expect(declarations(control)).toEqual({ opacity: "1" });
  });

  test("opacity stays out of the universal rule, where it would undo an svg's own attribute", () => {
    expect(declarations("*")).not.toHaveProperty("opacity");
  });

  test("the parts of a date or time field take the field's color, only while disabled", () => {
    const parts: string[] = [];
    postcss.parse(css).walkRules(/::-webkit-datetime-edit/, (rule) => {
      parts.push(rule.selector);
      expect(rule.selector).toMatch(/^input:disabled::/);
      expect(declarations(rule.selector)).toEqual({ color: "inherit" });
    });
    expect(parts).toContain("input:disabled::-webkit-datetime-edit-text");
    expect(parts).toContain("input:disabled::-webkit-datetime-edit-year-field");
    expect(parts).toHaveLength(9);
  });

  test("table cells sit edge to edge", () => {
    expect(declarations("table")).toEqual({
      "border-collapse": "collapse",
      "border-spacing": "0",
    });
  });

  test("a text field is twenty characters wide unless it says otherwise", () => {
    const fields = declarations("textarea:not([cols])");
    expect(fields).toEqual({ "inline-size": "20ch" });
    postcss.parse(css).walkRules((rule) => {
      if (rule.selectors.includes("textarea:not([cols])"))
        expect(rule.selectors[0]).toMatch(/^input:is\(.*\):not\(\[size\]\)$/);
    });
  });

  test("q adds no quotation marks", () => {
    expect(declarations("q::before")).toEqual({ content: "none" });
    expect(declarations("q::after")).toEqual({ content: "none" });
  });
});

describe("the mixin", () => {
  const compile = (source: string) =>
    sass.compileString(source, { loadPaths: [resolve(__dirname, "../src")] })
      .css;

  test("emits into the layer the kit names, and nothing outside it", () => {
    const output = compile(
      '@use "index" as reset; @layer kit.reset { @include reset.rules; }',
    );
    const outside: string[] = [];
    postcss.parse(output).walkRules((rule) => {
      if (layerOf(rule) !== "kit.reset") outside.push(rule.selector);
    });
    expect(outside).toEqual([]);
  });

  const appearances = (appearance: string) => {
    const output = compile(
      `@use "index" as reset; @layer kit.reset { @include reset.rules($appearance: ${appearance}); }`,
    );
    const found: Record<string, string> = {};
    postcss
      .parse(output)
      .walkDecls(
        "appearance",
        (declaration) =>
          (found[(declaration.parent as Rule).selector] = declaration.value),
      );
    return found;
  };

  test("leaves every control native unless the kit opts in", () => {
    expect(
      compile(
        '@use "index" as reset; @layer kit.reset { @include reset.rules; }',
      ),
    ).not.toContain("appearance");
  });

  test("takes a control out of the browser's drawing only when the kit names it", () => {
    expect(appearances("(checkbox: none)")).toEqual({
      "input[type=checkbox]": "none",
    });
  });

  test("clears the parts an engine draws as pseudo-elements, each in a rule of its own", () => {
    const found = appearances("(number: none, search: none, range: none)");
    expect(found).toMatchObject({
      "input[type=number]": "textfield",
      "input[type=number]::-webkit-inner-spin-button": "none",
      "input[type=search]::-webkit-search-cancel-button": "none",
      "input[type=range]::-webkit-slider-thumb": "none",
    });
    for (const selector of Object.keys(found))
      expect(selector).not.toContain(",");
  });

  test("with select: base-closed, makes the closed select customizable and leaves its menu native", () => {
    expect(appearances("(select: base-closed)")).toEqual({
      select: "base-select",
    });
  });

  test("with select: base, also draws the picker in the page and clears it, in a rule of its own", () => {
    const output = compile(
      '@use "index" as reset; @layer kit.reset { @include reset.rules($appearance: (select: base)); }',
    );
    const picker: Record<string, string> = {};
    postcss.parse(output).walkRules((rule) => {
      if (rule.selector === "::picker(select)")
        rule.walkDecls(
          (declaration) => (picker[declaration.prop] = declaration.value),
        );
    });
    expect(picker).toMatchObject({
      appearance: "base-select",
      background: "none",
      border: "0 solid",
      padding: "0",
      margin: "0",
    });
  });

  test("with select: none, draws no arrow", () => {
    expect(appearances("(select: none)")).toEqual({ select: "none" });
  });

  test("refuses a control it does not know, a value a control does not take, and anything but a map", () => {
    expect(() =>
      compile(
        '@use "index" as reset; @include reset.rules($appearance: (knob: none));',
      ),
    ).toThrow(/no control knob/);
    expect(() =>
      compile(
        '@use "index" as reset; @include reset.rules($appearance: (checkbox: base));',
      ),
    ).toThrow(/checkbox becomes none, not base/);
    expect(() =>
      compile(
        '@use "index" as reset; @include reset.rules($appearance: true);',
      ),
    ).toThrow(/is a map from a control/);
  });

  describe("with $scope", () => {
    const rulesOf = (parameters: string) => {
      const rules: { selectors: string[]; declarations: string[] }[] = [];
      postcss
        .parse(
          compile(
            `@use "index" as reset; @layer kit.reset { @include reset.rules(${parameters}); }`,
          ),
        )
        .walkRules((rule) => {
          rules.push({
            selectors: rule.selectors,
            declarations: rule.nodes.map(String),
          });
        });
      return rules;
    };
    const appearance =
      "$appearance: (checkbox: none, range: none, select: base, number: none, search: none, color: none, progress: none, meter: none)";
    const within = ":where(.inbox, .inbox *)";

    test("writes every rule the page has, kept to the container, but the body's height", () => {
      const scoped = rulesOf(`$scope: ".inbox", ${appearance}`);
      const page = rulesOf(appearance).filter(
        ({ selectors }) => !selectors.includes("body"),
      );
      for (const { selectors } of scoped)
        for (const selector of selectors)
          expect(selector).toMatch(/:where\(\.inbox(, \.inbox \*)?\)/);
      // Taken out again, the scope leaves the page's own rules, in order.
      const bare = scoped.map(({ selectors, declarations }) => ({
        selectors: selectors.map((selector) =>
          selector === ":where(.inbox)" ? "html" : selector.replace(within, ""),
        ),
        declarations,
      }));
      expect(bare).toEqual(page);
    });

    test("puts the scope before a pseudo-element, and on the element a selector ends in", () => {
      const selectors = rulesOf('$scope: ".inbox"').flatMap(
        (rule) => rule.selectors,
      );
      expect(selectors).toContain(`*${within}::before`);
      expect(selectors).toContain(`${within}::placeholder`);
      expect(selectors).toContain(`details[open] > summary${within}`);
    });

    test("takes any selector, a list included", () => {
      const [universal] = rulesOf('$scope: "[data-embed], .a > .b"');
      expect(universal.selectors[0]).toBe(
        "*:where([data-embed], .a > .b, [data-embed] *, .a > .b *)",
      );
    });

    test("reads a quoted value and an escaped character as text", () => {
      for (const scope of [
        `[data-x="a::b"]`,
        `[href="?a&b"]`,
        String.raw`.w-50\%`,
        String.raw`.hover\:before\:block`,
      ]) {
        const [universal] = rulesOf(
          `$scope: '${scope.replaceAll("\\", "\\\\")}'`,
        );
        expect(universal.selectors[0]).toBe(`*:where(${scope}, ${scope} *)`);
      }
    });

    test("refuses what is not a selector for an element", () => {
      for (const scope of ["[data-embed]", '""', "true"])
        expect(() => rulesOf(`$scope: ${scope}`)).toThrow(
          /is a selector in quotes/,
        );
      for (const scope of [
        ".inbox::before",
        ".inbox:before",
        ".inbox:first-line",
        "& .inbox",
        "%inbox",
      ])
        expect(() => rulesOf(`$scope: "${scope}"`)).toThrow(
          /no pseudo-element, no & and no placeholder/,
        );
      for (const scope of ["> .inbox", ".inbox >", ".a, .inbox +"])
        expect(() => rulesOf(`$scope: "${scope}"`)).toThrow(
          /no combinator at either end/,
        );
      expect(() => rulesOf('$scope: ".inbox {"')).toThrow(/expected selector/);
    });
  });

  test("takes the kit's name for the cursor property", () => {
    const output = compile(
      '@use "index" as reset; @layer kit.reset { @include reset.rules($cursor-property: --kit--cursor); }',
    );
    expect(output).toContain("cursor: var(--kit--cursor, inherit)");
    expect(output).not.toContain("--reset--cursor");
  });
});

// TypeScript 6 and later refuse a side-effect import they find no types for.
describe("the package", () => {
  const { Bundler, Node16 } = typescript.ModuleResolutionKind;
  const { CommonJS, ESNext } = typescript.ModuleKind;

  test.each(["hard-reset", "hard-reset/css"])(
    "gives TypeScript declarations for an import of %s, from either kind of module",
    (name) => {
      for (const [moduleResolution, mode] of [
        [Bundler, ESNext],
        [Node16, ESNext],
        [Node16, CommonJS],
      ] as const) {
        const { resolvedModule } = typescript.resolveModuleName(
          name,
          __filename,
          { moduleResolution },
          typescript.sys,
          undefined,
          undefined,
          mode,
        );
        // `.cts`, since a CommonJS file may not import an ES module's types.
        expect(resolvedModule?.resolvedFileName).toBe(
          resolve(__dirname, "../src/reset.d.cts"),
        );
      }
    },
  );
});
