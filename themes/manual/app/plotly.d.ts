// plotly.js's prebuilt bundle, which app/components/Output.tsx loads to draw
// a chart (the same file the shared renderer's Plotly renderer loads, so the
// build carries one copy). plotly.js ships no types of its own.
declare module 'plotly.js/dist/plotly' {
  const Plotly: unknown;
  export default Plotly;
}
