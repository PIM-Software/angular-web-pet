import { TestBed } from '@angular/core/testing';
import { afterEach, expect, it, vi } from 'vitest';
import { ChatProductCardComponent } from './chat-product-card.component';

afterEach(() => TestBed.resetTestingModule());
it('escapes names, retains stock distinctions and disables selection while pending', () => {
  const fixture = TestBed.createComponent(ChatProductCardComponent);
  fixture.componentRef.setInput('product', {
    id: 'blue',
    name: '<b>Maceta</b>',
    imageUrl: 'https://host/pot.webp',
    presentation: '10 L',
    priceLabel: '$ 3.200 ARS',
    variant: 'Azul',
    actions: [{ id: 'stock', label: 'Consultar stock' }],
    availability: [
      { code: 'north', label: 'Norte', status: 'available' },
      { code: 'south', label: 'Sur', status: 'error', reason: 'Consulta fallida' }
    ]
  });
  const selected = vi.fn();
  fixture.componentInstance.selected.subscribe(selected);
  fixture.detectChanges();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('h3')?.textContent).toBe('<b>Maceta</b>');
  expect(el.querySelector('b')).toBeNull();
  expect(el.textContent).toContain('$ 3.200 ARS');
  expect(el.textContent).toContain('Disponible');
  expect(el.textContent).toContain('Error al consultar');
  const button = el.querySelector('button')!;
  expect(button.getAttribute('aria-label')).toContain('10 L · Azul');
  button.click();
  expect(selected).toHaveBeenCalledWith('stock');
  fixture.componentRef.setInput('pending', true);
  fixture.detectChanges();
  button.click();
  expect(selected).toHaveBeenCalledTimes(1);
  el.querySelector('img')?.dispatchEvent(new Event('error'));
  fixture.detectChanges();
  expect(el.querySelector('img')).toBeNull();
  expect(el.querySelector('.product-card__image')).toBeNull();
});
