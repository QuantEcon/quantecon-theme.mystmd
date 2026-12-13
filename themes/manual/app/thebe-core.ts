// An empty module in place of thebe-core (vite.config.ts `resolve.alias`):
// the manual never loads thebe-core, which thebe-react would otherwise pull
// into every page's script. Nothing here is called; anything that asked for
// thebe-core would find nothing and report that it failed to load.
export {};
