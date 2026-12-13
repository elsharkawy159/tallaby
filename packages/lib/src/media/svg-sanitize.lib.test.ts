import { describe, expect, it } from "vitest";
import { sanitizeLogoSvg } from "./svg-sanitize.lib";

const NS = 'xmlns="http://www.w3.org/2000/svg"';

describe("sanitizeLogoSvg", () => {
  it("keeps a plain logo, with gradients and internal refs", () => {
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
<!-- made by hand -->
<svg ${NS} xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100" width="100" height="100">
  <title>Logo &amp; co</title>
  <defs>
    <linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>
    <clipPath id="c"><rect width="100" height="100" rx="12"/></clipPath>
  </defs>
  <g clip-path="url(#c)"><circle id="dot" cx="50" cy="50" r="40" fill="url(#g)"/></g>
  <use xlink:href="#dot" transform="translate(10 10)"/>
  <style>.a { fill: #333 } .b > .c { stroke: url(#g) }</style>
</svg>`;
    const out = sanitizeLogoSvg(svg);
    expect(out).not.toBeNull();
    expect(out).toContain('<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 100 100"');
    expect(out).toContain('fill="url(#g)"');
    expect(out).toContain('<use xlink:href="#dot"');
    expect(out).toContain("<title>Logo &amp; co</title>");
    expect(out).toContain(".b &gt; .c");
    expect(out).not.toContain("<!--");
    expect(out).not.toContain("<?xml");
  });

  it("adds the SVG namespace and drops editor metadata and unknown attributes", () => {
    const out = sanitizeLogoSvg(
      `<svg viewBox="0 0 10 10" data-name="x" inkscape:version="1"><metadata><rdf:RDF><cc:Work/></rdf:RDF></metadata><path d="M0 0h10v10z" sodipodi:nodetypes="ccc"/></svg>`,
    );
    expect(out).toBe(`<svg ${NS} viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg>`);
  });

  it.each([
    ["script", `<svg ${NS}><script>alert(1)</script></svg>`],
    ["script in any case", `<svg ${NS}><SCRIPT>alert(1)</SCRIPT></svg>`],
    ["namespaced script", `<svg ${NS}><svg:script>alert(1)</svg:script></svg>`],
    ["script inside dropped metadata", `<svg ${NS}><metadata><script>alert(1)</script></metadata></svg>`],
    ["onload", `<svg ${NS} onload="alert(1)"><path d="M0 0"/></svg>`],
    ["onclick in caps", `<svg ${NS}><rect ONCLICK="alert(1)" width="1" height="1"/></svg>`],
    ["foreignObject", `<svg ${NS}><foreignObject><div>x</div></foreignObject></svg>`],
    ["animation that can set an href", `<svg ${NS}><set attributeName="href" to="javascript:alert(1)"/></svg>`],
    ["link", `<svg ${NS}><a href="https://evil.example"><path d="M0 0"/></a></svg>`],
    ["image", `<svg ${NS}><image href="https://evil.example/a.png"/></svg>`],
    ["external use", `<svg ${NS}><use href="https://evil.example/x.svg#a"/></svg>`],
    ["data use", `<svg ${NS}><use xlink:href="data:image/svg+xml;base64,PHN2Zz4="/></svg>`],
    ["href on a shape", `<svg ${NS}><rect href="#a" width="1" height="1"/></svg>`],
    ["unknown namespaced href", `<svg ${NS}><rect foo:href="https://evil.example" width="1" height="1"/></svg>`],
    ["javascript in a value", `<svg ${NS}><rect fill="javascript:alert(1)" width="1" height="1"/></svg>`],
    ["encoded javascript", `<svg ${NS}><use href="&#106;avascript:alert(1)"/></svg>`],
    ["external url() in fill", `<svg ${NS}><rect fill="url(https://evil.example/a#b)" width="1" height="1"/></svg>`],
    ["external url() in style attr", `<svg ${NS}><rect style="fill:url('https://evil.example/x')" width="1" height="1"/></svg>`],
    ["@import in style", `<svg ${NS}><style>@import url(https://evil.example/a.css);</style></svg>`],
    ["url() in style element", `<svg ${NS}><style>.a{background:url(https://evil.example/a.png)}</style></svg>`],
    ["css escapes", `<svg ${NS}><style>.a{background:\\75rl(x)}</style></svg>`],
    ["DOCTYPE with entities", `<!DOCTYPE svg [<!ENTITY a "aaaa">]><svg ${NS}><title>&a;</title></svg>`],
    ["unknown entity", `<svg ${NS}><title>&a;</title></svg>`],
    ["CDATA", `<svg ${NS}><style><![CDATA[.a{}]]></style></svg>`],
    ["processing instruction", `<svg ${NS}><?php echo 1 ?></svg>`],
    ["wrong namespace", `<svg xmlns="http://www.w3.org/1999/xhtml"><path d="M0 0"/></svg>`],
    ["not an svg root", `<html><svg ${NS}/></html>`],
    ["two roots", `<svg ${NS}/><svg ${NS}/>`],
    ["text after the root", `<svg ${NS}/>hello`],
    ["unclosed", `<svg ${NS}><g>`],
    ["mismatched", `<svg ${NS}><g></path></svg>`],
    ["broken tag", `<svg ${NS}><rect width="1" <script></svg>`],
    ["empty", ``],
  ])("refuses %s", (_name, svg) => {
    expect(sanitizeLogoSvg(svg)).toBeNull();
  });

  it("refuses an oversized or too deep SVG", () => {
    expect(sanitizeLogoSvg(`<svg ${NS}>${"<g>".repeat(70)}${"</g>".repeat(70)}</svg>`)).toBeNull();
    expect(sanitizeLogoSvg(`<svg ${NS}><desc>${"a".repeat(200_001)}</desc></svg>`)).toBeNull();
  });

  it("escapes attribute values again", () => {
    expect(sanitizeLogoSvg(`<svg ${NS}><title>a &lt;b&gt;</title><rect id='a"b' width="1" height="1"/></svg>`)).toBe(
      `<svg ${NS}><title>a &lt;b&gt;</title><rect id="a&quot;b" width="1" height="1"/></svg>`,
    );
  });
});
