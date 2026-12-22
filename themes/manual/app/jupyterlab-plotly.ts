// An empty module in place of jupyterlab-plotly (vite.config.ts
// `resolve.alias`): the manual draws Plotly charts itself, with its own
// plotly.js (app/components/Output.tsx), and never hands one to the shared
// renderer, so nothing here is called. Without it the build would also carry
// the plotly.js that jupyterlab-plotly depends on, an older one with its own
// map libraries, as a second chunk.
export {};
