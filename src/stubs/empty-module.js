// jsPDF lazily imports html2canvas, dompurify and canvg for its .html()/SVG helpers.
// GridPulse draws its PDF with the vector API only, so these resolve to an empty module
// and ~370 kB of unused chunks drop out of the build.
export default {}
