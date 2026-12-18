import { signal } from '@angular/core';
import {
  AssistantChatProduct,
  AssistantChatProvider,
  AssistantChatRequest,
  AssistantChatResponse
} from '@pim-software/web-pet';

const name =
  'Maceta de cerámica esmaltada para plantas de interior · edición artesanal con terminación mate y base reforzada';
const product = (id: string, variant: string): AssistantChatProduct => ({
  id,
  name,
  variant,
  presentation: '10 L · 24 × 28 cm',
  priceLabel: '$ 3.200',
  imageUrl: id === 'pot-blue-10' ? 'host-assets/pot.svg' : 'javascript:alert(1)',
  actions: [
    { id: 'stock', label: 'Consultar stock' },
    { id: 'select', label: 'Elegir opción' }
  ],
  availability: [
    { code: 'north', label: 'Norte', status: 'pending' },
    { code: 'south', label: 'Sur', status: 'pending' }
  ]
});
class ProductProvider implements AssistantChatProvider {
  readonly requests = signal(0);
  readonly selection = signal('ninguna');
  private failedStock = false;
  reply(request: AssistantChatRequest): Promise<AssistantChatResponse> {
    this.requests.update((count) => count + 1);
    if (request.action)
      this.selection.set(request.action.productId + ' / ' + request.action.actionId);
    return new Promise((resolve, reject) => {
      // Intentionally ignores abort: the library must discard a late action result.
      setTimeout(
        () => {
          if (request.action) {
            const { productId, actionId } = request.action;
            if (actionId === 'select') {
              resolve({ kind: 'message', text: 'Opción elegida en el host: ' + productId });
              return;
            }
            if (!this.failedStock) {
              this.failedStock = true;
              reject(new Error('Private stock fixture'));
              return;
            }
            const selected = product(
              productId,
              productId === 'pot-blue-10' ? 'Azul noche' : 'Terracota'
            );
            resolve({
              kind: 'products',
              text: 'Disponibilidad de la opción elegida.',
              products: [
                {
                  ...selected,
                  availability: [
                    { code: 'north', label: 'Norte', status: 'available' },
                    {
                      code: 'south',
                      label: 'Sur',
                      status: 'error',
                      reason: 'No pudimos consultar esta sucursal. Volvé a intentarlo.'
                    }
                  ]
                }
              ]
            });
          } else if (request.text === 'ayuda')
            resolve({ kind: 'message', text: 'Podés consultar las opciones y su disponibilidad.' });
          else if (request.text === 'vacio') resolve({ kind: 'products', products: [] });
          else if (request.text === 'uno')
            resolve({
              kind: 'products',
              text: 'Una opción para tu búsqueda.',
              products: [
                {
                  ...product('pot-clay-10', 'Terracota'),
                  imageUrl: 'host-assets/missing-pot.webp',
                  availability: [
                    { code: 'north', label: 'Norte', status: 'out_of_stock' },
                    {
                      code: 'south',
                      label: 'Sur',
                      status: 'unknown',
                      reason: 'Sin datos de disponibilidad.'
                    }
                  ]
                }
              ]
            });
          else if (request.text === 'texto')
            resolve({
              kind: 'products',
              products: [
                {
                  ...product('literal', 'Azul'),
                  name: '<img src=x onerror=alert(1)>',
                  variant: '<b>Texto literal</b>'
                }
              ]
            });
          else
            resolve({
              kind: 'products',
              text: 'Encontré estas opciones. Elegí una para consultar su disponibilidad.',
              products: [product('pot-blue-10', 'Azul noche'), product('pot-clay-10', 'Terracota')]
            });
        },
        request.action?.actionId === 'stock' ? 1400 : 100
      );
    });
  }
}
export const productProvider = new ProductProvider();
