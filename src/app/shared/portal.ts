import { Directive, ElementRef, inject, OnDestroy, OnInit } from '@angular/core';
import { DOCUMENT } from '@angular/common';

/**
 * Déplace l'élément dans <body> : une fenêtre en position fixe doit couvrir tout l'écran,
 * même quand un parent du layout crée son propre repère (transform, filter…).
 */
@Directive({ selector: '[appPortal]' })
export class Portal implements OnInit, OnDestroy {
  private readonly el  = inject(ElementRef<HTMLElement>);
  private readonly doc = inject(DOCUMENT);

  ngOnInit()    { this.doc.body.appendChild(this.el.nativeElement); }
  ngOnDestroy() { this.el.nativeElement.remove(); }
}
