import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AssistantChatService } from './assistant-chat.service';
import { AssistantStateService } from './assistant-state.service';
import { ASSISTANT_CHAT_PROVIDER, AssistantChatResponse } from './assistant-chat-provider';

describe('AssistantChatService', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({ providers: [AssistantChatService] });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });

  it('ignores whitespace and accepts a single message while awaiting a response', async () => {
    const chat = TestBed.inject(AssistantChatService);
    expect(chat.send('  ')).toBe(false);
    expect(chat.messages()).toEqual([]);
    expect(chat.pending()).toBe(false);

    expect(chat.send('  Hola  ')).toBe(true);
    expect(chat.pending()).toBe(true);
    expect(chat.send('Duplicado')).toBe(false);
    expect(chat.messages().map(({ text }) => text)).toEqual(['Hola']);

    await vi.runAllTimersAsync();
    expect(chat.pending()).toBe(false);
    expect(chat.messages().map(({ author, text }) => [author, text])).toEqual([
      ['user', 'Hola'],
      ['assistant', 'Recibí tu mensaje: «Hola». Esta es una respuesta de demostración.']
    ]);
  });

  it('thinks while awaiting the provider and speaks briefly when it answers', async () => {
    const chat = TestBed.inject(AssistantChatService);
    const assistant = TestBed.inject(AssistantStateService);
    assistant.setEmotion('sleeping');
    chat.send('¿Qué puedo hacer?');
    expect(assistant.emotion()).toBe('thinking');
    await vi.advanceTimersByTimeAsync(700);
    expect(assistant.emotion()).toBe('talking');
    expect(chat.messages().at(-1)?.text).toContain('Escribí una consulta');
    await vi.runAllTimersAsync();
    expect(assistant.emotion()).toBe('idle');
  });

  it('drops a cancelled reply and does not let it change a newer emotion', async () => {
    let finish!: (response: AssistantChatResponse) => void;
    TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, {
      useValue: { reply: () => new Promise<AssistantChatResponse>((resolve) => (finish = resolve)) }
    });
    const chat = TestBed.inject(AssistantChatService);
    const assistant = TestBed.inject(AssistantStateService);
    chat.send('Primera');
    const first = finish;
    chat.cancel();
    expect(assistant.emotion()).toBe('idle');
    chat.send('Segunda');
    const second = finish;
    first({ kind: 'message', text: 'Respuesta descartada' });
    await Promise.resolve();
    expect(chat.messages()).toHaveLength(2);
    expect(assistant.emotion()).toBe('thinking');
    second({ kind: 'empty' });
    await Promise.resolve();
    expect(assistant.emotion()).toBe('confused');
  });

  it('shows an error, goes back to thinking on retry, and keeps an explicit host emotion', async () => {
    const reply = vi
      .fn()
      .mockRejectedValueOnce(new Error('provider detail'))
      .mockResolvedValueOnce({ kind: 'message', text: 'Listo' });
    TestBed.overrideProvider(ASSISTANT_CHAT_PROVIDER, { useValue: { reply } });
    const chat = TestBed.inject(AssistantChatService);
    const assistant = TestBed.inject(AssistantStateService);
    chat.send('Consulta');
    await Promise.resolve();
    expect(assistant.emotion()).toBe('error');
    expect(chat.error()).not.toContain('provider detail');
    expect(chat.retry()).toBe(true);
    expect(assistant.emotion()).toBe('thinking');
    assistant.setEmotion('success');
    await vi.runAllTimersAsync();
    expect(assistant.emotion()).toBe('success');
    expect(chat.messages().filter(({ author }) => author === 'user')).toHaveLength(1);
  });

  it('honors a temporary host override and an explicit reset during a request', () => {
    const chat = TestBed.inject(AssistantChatService);
    const assistant = TestBed.inject(AssistantStateService);
    chat.send('Consulta');
    assistant.temporaryEmotion('idle', 200);
    expect(assistant.emotion()).toBe('idle');
    vi.advanceTimersByTime(200);
    expect(assistant.emotion()).toBe('thinking');
    assistant.resetEmotion();
    expect(assistant.emotion()).toBe('idle');
  });

  it('keeps an in-flight reaction across a temporary hide', async () => {
    const chat = TestBed.inject(AssistantChatService);
    const assistant = TestBed.inject(AssistantStateService);
    chat.send('Consulta');
    assistant.hide();
    expect(assistant.emotion()).toBe('hidden');
    assistant.show();
    expect(assistant.emotion()).toBe('thinking');
    await vi.advanceTimersByTimeAsync(700);
    expect(assistant.emotion()).toBe('talking');
    await vi.runAllTimersAsync();
    expect(assistant.emotion()).toBe('idle');
  });

  it('cancels the pending reply when the widget is destroyed', async () => {
    const chat = TestBed.inject(AssistantChatService);
    chat.send('Hola');
    TestBed.resetTestingModule();
    await vi.runAllTimersAsync();
    expect(chat.messages()).toHaveLength(0);
  });
});
