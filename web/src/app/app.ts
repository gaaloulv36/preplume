import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  // Match path and the section query param, so only the current section link is active.
  protected readonly sectionMatch = { paths: 'exact', queryParams: 'subset', fragment: 'ignored', matrixParams: 'ignored' } as const;
}
