/** Unified public entry for Solar's GTS execution engine. The underlying
 * implementation and persisted Cortex keys remain readable for migrations. */
export {CortexRuntime as GTSRuntime} from '../lib/cortex/runtime.ts';
export {runCortexTools as runGTSTools} from '../lib/cortex/tool-runtime.ts';
export {CORTEX_OPTIMIZER as GTS_NAME,CORTEX_OPTIMIZER_VERSION as GTS_VERSION} from '../lib/cortex/types.ts';
