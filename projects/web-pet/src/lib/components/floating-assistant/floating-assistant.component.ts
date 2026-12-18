import { ChatProductCardComponent } from '../chat-product-card/chat-product-card.component';
import { DatePipe } from '@angular/common';
import { CdkConnectedOverlay, CdkOverlayOrigin, ConnectedPosition } from '@angular/cdk/overlay';
import { CdkDrag, CdkDragEnd, CdkDragHandle, CdkDragStart } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterRenderEffect,
  HostListener,
  computed,
  inject,
  signal,
  viewChild
} from '@angular/core';

import { AssistantEmotion } from '../../models/assistant-emotion.type';
import { ASSISTANT_ANIMATION_ASSET_PROVIDER } from '../../services/assistant-animation-asset.provider';
import {
  ASSISTANT_ANIMATION_RENDERER_FACTORY,
  AssistantAnimationRenderer
} from '../../services/assistant-animation-renderer';
import { AssistantAssetPreloaderService } from '../../services/assistant-asset-preloader.service';
import { AssistantChatService } from '../../services/assistant-chat.service';
import { AssistantStateService } from '../../services/assistant-state.service';
import { AssistantInactivityService } from '../../services/assistant-inactivity.service';
import { ASSISTANT_OPTIONS } from '../../services/assistant-options';

@Component({
  selector: 'pim-floating-assistant',
  standalone: true,
  imports: [
    CdkDrag,
    CdkDragHandle,
    CdkOverlayOrigin,
    CdkConnectedOverlay,
    DatePipe,
    ChatProductCardComponent
  ],
  providers: [AssistantInactivityService, AssistantChatService],
  templateUrl: './floating-assistant.component.html',
  styleUrl: './floating-assistant.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class FloatingAssistantComponent {
  protected readonly assistant = inject(AssistantStateService);
  protected readonly chat = inject(AssistantChatService);
  protected readonly draft = signal('');
  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');
  private readonly chatInput = viewChild<ElementRef<HTMLTextAreaElement>>('chatInput');
  private readonly chatLog = viewChild<ElementRef<HTMLElement>>('chatLog');
  private focusComposerOnAttach = false;

  private readonly options = inject(ASSISTANT_OPTIONS);
  protected readonly name = this.options.name;
  protected readonly draggingEnabled = this.options.draggable !== false;
  protected readonly rightDocked = this.options.draggable === 'right-edge';
  protected readonly chatOptions = this.options.chat;
  private readonly preloader = inject(AssistantAssetPreloaderService);
  private readonly assetProvider = inject(ASSISTANT_ANIMATION_ASSET_PROVIDER);
  readonly preloadResult = this.preloader.preload(this.assetProvider.getPreloadAssets());
  private readonly rendererFactory = inject(ASSISTANT_ANIMATION_RENDERER_FACTORY);
  private readonly visualHost = viewChild<ElementRef<HTMLElement>>('visualHost');
  private renderer: AssistantAnimationRenderer | undefined;
  private rendererHost: HTMLElement | undefined;
  private renderedEmotion: AssistantEmotion | undefined;
  private dragClickGuard = false;
  private dragClickGuardTimer: ReturnType<typeof setTimeout> | undefined;
  private resizeFrame: number | undefined;

  protected readonly position = this.assistant.position;
  readonly restoreTransform = computed(() => {
    const position = this.position();
    return `translate3d(${this.rightDocked ? 0 : position.x}px, ${position.y}px, 0)`;
  });
  private readonly panelOverlay = viewChild(CdkConnectedOverlay);
  private readonly mascotButton = viewChild<ElementRef<HTMLButtonElement>>('mascotButton');
  private readonly restoreButton = viewChild<ElementRef<HTMLButtonElement>>('restoreButton');
  private wasHidden = this.assistant.hidden();

  readonly panelPositions: ConnectedPosition[] = [
    { originX: 'start', originY: 'bottom', overlayX: 'end', overlayY: 'bottom' },
    { originX: 'end', originY: 'bottom', overlayX: 'start', overlayY: 'bottom' },
    { originX: 'end', originY: 'top', overlayX: 'end', overlayY: 'bottom' },
    { originX: 'end', originY: 'bottom', overlayX: 'end', overlayY: 'top' }
  ];

  constructor() {
    this.assistant.ensurePositionInViewport();
    inject(AssistantInactivityService);
    afterRenderEffect(() => {
      const input = this.chatInput()?.nativeElement;
      if (input && this.focusComposerOnAttach) {
        this.focusComposerOnAttach = false;
        input.focus({ preventScroll: true });
      }
    });
    afterRenderEffect(() => {
      this.chat.messages();
      this.chat.pending();
      const log = this.chatLog()?.nativeElement;
      if (log) log.scrollTop = log.scrollHeight;
    });
    afterRenderEffect(() => {
      this.renderVisual();
      this.position();
      this.chat.messages();
      this.chat.pending();
      this.chat.error();
      this.chat.notice();
      this.draft();
      const overlay = this.panelOverlay()?.overlayRef;
      if (overlay?.hasAttached()) {
        overlay.updatePosition();
      }
      const hidden = this.assistant.hidden();
      const target = hidden ? this.restoreButton() : (this.chatInput() ?? this.mascotButton());
      if (hidden !== this.wasHidden && target) {
        target.nativeElement.focus({ preventScroll: true });
        this.wasHidden = hidden;
      }
    });
    inject(DestroyRef).onDestroy(() => {
      if (this.resizeFrame !== undefined) cancelAnimationFrame(this.resizeFrame);
      this.disposeRenderer();
      this.clearDragClickGuardTimer();
      this.assistant.resetEmotion();
      this.assistant.setDragging(false);
    });
  }

  @HostListener('window:resize')
  onWindowResize(): void {
    if (this.resizeFrame !== undefined) return;
    // Read settled geometry once per frame, not transient resize-event dimensions.
    this.resizeFrame = requestAnimationFrame(() => {
      this.resizeFrame = undefined;
      this.assistant.ensurePositionInViewport();
    });
  }

  onMascotClick(event?: MouseEvent): void {
    if (this.dragClickGuard) {
      return;
    }

    this.assistant.wake();
    this.focusComposerOnAttach = this.assistant.collapsed() && event?.detail === 0;
    this.assistant.toggleCollapsed();
  }

  onMinimizeClick(): void {
    if (!this.assistant.collapsed()) {
      this.assistant.toggleCollapsed();
    }
    this.mascotButton()?.nativeElement.focus({ preventScroll: true });
  }

  onOverlayKeydown(event: KeyboardEvent): void {
    if (
      event.key !== 'Escape' ||
      !(event.target instanceof Node) ||
      (!this.panel()?.nativeElement.contains(event.target) &&
        !this.mascotButton()?.nativeElement.contains(event.target))
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    this.onMinimizeClick();
  }

  /** Submit a host suggestion through the same provider as a typed message. */
  sendQuery(text: string): boolean {
    const query = text.trim();
    if (!query || query.length > 500 || this.chat.pending()) return false;
    const input = this.chatInput()?.nativeElement;
    this.assistant.restore();
    this.assistant.wake();
    if (!this.chat.send(query)) return false;
    if (input) input.focus({ preventScroll: true });
    else this.focusComposerOnAttach = true;
    return true;
  }

  protected actChat(messageIndex: number, productId: string, actionId: string): void {
    if (this.chat.act(messageIndex, productId, actionId)) {
      this.chatInput()?.nativeElement.focus({ preventScroll: true });
    }
  }

  protected retryChat(): void {
    if (this.chat.retry()) this.chatInput()?.nativeElement.focus({ preventScroll: true });
  }

  protected cancelChat(): void {
    this.chat.cancel();
    this.chatInput()?.nativeElement.focus({ preventScroll: true });
  }

  protected onComposerKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing) {
      return;
    }
    this.sendChat(event);
  }

  protected sendChat(event: Event): void {
    event.preventDefault();
    if (this.chat.send(this.draft())) {
      this.draft.set('');
      this.chatInput()?.nativeElement.focus({ preventScroll: true });
    }
  }

  onMascotKeydown(event: KeyboardEvent): void {
    if (!this.draggingEnabled || event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const delta: Record<string, { x: number; y: number }> = {
      ArrowLeft: { x: -20, y: 0 },
      ArrowRight: { x: 20, y: 0 },
      ArrowUp: { x: 0, y: -20 },
      ArrowDown: { x: 0, y: 20 }
    };
    if (this.rightDocked && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) return;
    const movement = delta[event.key];
    if (movement) {
      event.preventDefault();
      this.assistant.wake();
      const current = this.position();
      this.assistant.setPosition({ x: current.x + movement.x, y: current.y + movement.y });
    }
  }

  updatePanelPosition(): void {
    this.panelOverlay()?.overlayRef?.updatePosition();
  }

  onDragStarted(_event: CdkDragStart): void {
    if (!this.draggingEnabled) return;
    this.clearDragClickGuardTimer();
    this.dragClickGuard = true;
    this.assistant.setDragging(true);
  }

  onDragEnded(event: CdkDragEnd): void {
    if (!this.draggingEnabled) return;
    this.assistant.setPosition(event.source.getFreeDragPosition());
    event.source.setFreeDragPosition(this.position());
    this.assistant.setDragging(false);

    this.clearDragClickGuardTimer();
    this.dragClickGuardTimer = setTimeout(() => {
      this.dragClickGuard = false;
      this.dragClickGuardTimer = undefined;
    }, 120);
  }

  onMouseEnter(): void {
    this.assistant.enterHover();
  }

  onMouseLeave(): void {
    this.assistant.leaveHover();
  }

  private renderVisual(): void {
    const host = this.visualHost()?.nativeElement;
    const emotion = this.assistant.emotion();
    if (host !== this.rendererHost) {
      this.disposeRenderer();
      if (host) {
        this.renderer = this.rendererFactory.create(host, this.assetProvider, this.name);
        this.rendererHost = host;
      }
    }
    if (this.renderer && emotion !== this.renderedEmotion) {
      this.renderer.render(emotion);
      this.renderedEmotion = emotion;
    }
  }

  private disposeRenderer(): void {
    const renderer = this.renderer;
    this.renderer = undefined;
    this.rendererHost = undefined;
    this.renderedEmotion = undefined;
    renderer?.destroy();
  }

  private clearDragClickGuardTimer(): void {
    if (this.dragClickGuardTimer !== undefined) {
      clearTimeout(this.dragClickGuardTimer);
      this.dragClickGuardTimer = undefined;
    }
  }
}
