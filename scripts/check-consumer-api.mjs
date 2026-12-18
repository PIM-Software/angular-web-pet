import { createRequire } from 'node:module';
import { join } from 'node:path';
import { writeFileSync, unlinkSync } from 'node:fs';

export function checkConsumerApi(host) {
  const require = createRequire(join(host, 'package.json'));
  const ts = require('typescript');
  const cases = [
    [
      'readonly-product-action',
      "import { AssistantChatRequest } from '@pim-software/web-pet'; declare const r: AssistantChatRequest; if(r.action) r.action.productId = 'other';",
      2540
    ],
    [
      'readonly-products',
      "import { AssistantChatProduct } from '@pim-software/web-pet'; declare const p: AssistantChatProduct; p.actions.push({id:'x',label:'X'});",
      2339
    ],
    [
      'invalid-stock-status',
      "import { AssistantChatAvailability } from '@pim-software/web-pet'; const a: AssistantChatAvailability = {code:'x',label:'X',status:'invented'};",
      2322
    ],
    [
      'readonly-chat-request',
      "import { AssistantChatRequest } from '@pim-software/web-pet'; declare const r: AssistantChatRequest; r.text = 'other';",
      2540
    ],
    [
      'readonly-chat-history',
      "import { AssistantChatRequest } from '@pim-software/web-pet'; declare const r: AssistantChatRequest; r.messages.push({author: 'user', text: 'x', timestamp: ''});",
      2339
    ],
    [
      'readonly-signal',
      "import { AssistantController } from '@pim-software/web-pet'; declare const c: AssistantController; c.hidden.set(true);",
      2339
    ],
    [
      'readonly-position',
      "import { AssistantController } from '@pim-software/web-pet'; declare const c: AssistantController; c.position().x = 200;",
      2540
    ],
    [
      'private-state',
      "import { AssistantStateService } from '@pim-software/web-pet'; console.log(AssistantStateService);",
      [2305, 2459]
    ],
    [
      'private-storage',
      "import { AssistantPositionStorageService } from '@pim-software/web-pet'; console.log(AssistantPositionStorageService);",
      2305
    ],
    [
      'private-widget-state',
      "import { FloatingAssistantComponent } from '@pim-software/web-pet'; declare const w: FloatingAssistantComponent; console.log(w.assistant);",
      2445
    ],
    [
      'private-widget-position',
      "import { FloatingAssistantComponent } from '@pim-software/web-pet'; declare const w: FloatingAssistantComponent; console.log(w.position);",
      2445
    ],
    [
      'no-deep-import',
      "import { AssistantStateService } from '@pim-software/web-pet/lib/services/assistant-state.service'; console.log(AssistantStateService);",
      2307
    ]
  ];
  const results = [];
  for (const [name, source, expected] of cases) {
    const file = join(host, 'src', '__api-contract.ts');
    try {
      writeFileSync(file, source);
      const program = ts.createProgram([file], {
        noEmit: true,
        strict: true,
        skipLibCheck: true,
        target: ts.ScriptTarget.ES2022,
        module: ts.ModuleKind.ESNext,
        moduleResolution: ts.ModuleResolutionKind.Bundler
      });
      const diagnostics = ts.getPreEmitDiagnostics(program);
      const codes = diagnostics.map((d) => d.code);
      // A bundled declaration may retain a local type (2459) without exporting it (2305).
      const passed =
        codes.length === 1 && (Array.isArray(expected) ? expected : [expected]).includes(codes[0]);
      results.push({ name, passed, expectedDiagnostic: expected, actualDiagnostics: codes });
      console.log('[consumer API]', name, passed ? 'PASS' : 'FAIL', codes);
    } finally {
      unlinkSync(file);
    }
  }
  return results;
}
