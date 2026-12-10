import { inject } from '@angular/core';
import { CanMatchFn, Router, Routes } from '@angular/router';
import { map } from 'rxjs';
import { CODE_JUDGE, FieldService, IL_EXPLORER } from './core/field.service';
import { NotInFieldComponent } from './shared/ui/not-in-field.component';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { ProblemsComponent } from './pages/problems/problems.component';
import { JobMatchComponent } from './pages/job-match/job-match.component';
import { InterviewComponent } from './pages/interview/interview.component';

const questions = () => import('./pages/questions/questions.component').then(m => m.QuestionsComponent);
const questionStudy = () => import('./pages/questions/study.component').then(m => m.StudyComponent);
const questionSection = () => import('./pages/questions/section.component').then(m => m.SectionComponent);
const softSkills = () => import('./pages/soft-skills/soft-skills.component').then(m => m.SoftSkillsComponent);
const ranks = () => import('./pages/ranks/ranks.component').then(m => m.RanksComponent);
const softLesson = () => import('./pages/soft-skills/lesson.component').then(m => m.LessonComponent);

const fieldPicker = () => import('./pages/field-picker/field-picker.component').then(m => m.FieldPickerComponent);

/** First run: until a field is chosen, every route goes to the picker. */
export const fieldChosenGuard: CanMatchFn = () =>
  inject(FieldService).hasChosen() || inject(Router).createUrlTree(['/welcome']);

/** Matches only when the current field has the feature (waits for the tracks to load). */
export function requireFeature(feature: string): CanMatchFn {
  return () => {
    const field = inject(FieldService);
    return field.load().pipe(map(() => field.has(feature)));
  };
}

/** Each code tool route: the real page when the field has the feature, else the "not in field" page. */
function gated(feature: string, label: string, route: Routes[number]): Routes {
  return [
    { ...route, canMatch: [requireFeature(feature)] },
    { path: route.path, component: NotInFieldComponent, title: route.title, data: { feature: label } },
  ];
}

const appRoutes: Routes = [
  { path: '', component: DashboardComponent, title: 'Dashboard' },
  { path: 'questions', loadComponent: questions, title: 'Questions' },
  // `study` must stay above `:sectionId` or it would be read as a section id.
  { path: 'questions/study', loadComponent: questionStudy, title: 'Study' },
  { path: 'questions/:sectionId', loadComponent: questionSection, title: 'Section' },
  // The old study page now lives under Questions: a ?topic= link goes straight to that topic's
  // due cards; anything else lands on the section grid. Other query params carry over.
  {
    path: 'cards',
    pathMatch: 'full',
    redirectTo: ({ queryParams }) =>
      queryParams['topic']
        ? inject(Router).createUrlTree(['/questions/study'], { queryParams: { ...queryParams, mode: 'due' } })
        : 'questions',
  },
  { path: 'soft-skills', loadComponent: softSkills, title: 'Soft Skills' },
  { path: 'soft-skills/:lessonId', loadComponent: softLesson, title: 'Soft Skills' },
  { path: 'ranks', loadComponent: ranks, title: 'Ranks' },
  ...gated(CODE_JUDGE, 'Algorithms', { path: 'problems', component: ProblemsComponent, title: 'Problems' }),
  ...gated(CODE_JUDGE, 'Coding problems', {
    path: 'problems/:id',
    loadComponent: () =>
      import('./pages/problem-detail/problem-detail.component').then(m => m.ProblemDetailComponent),
    title: 'Problem',
  }),
  ...gated(IL_EXPLORER, 'IL Explorer', {
    path: 'il',
    loadComponent: () => import('./pages/il-explorer/il-explorer.component').then(m => m.IlExplorerComponent),
    title: 'IL Explorer',
  }),
  { path: 'job-match', component: JobMatchComponent, title: 'Job Match' },
  {
    path: 'interviews',
    loadComponent: () => import('./pages/interviews/interviews.component').then(m => m.InterviewsComponent),
    title: 'Mock Interviews',
  },
  { path: 'interview/:id', component: InterviewComponent, title: 'Mock Interview' },
];

export const routes: Routes = [
  { path: 'welcome', loadComponent: fieldPicker, title: 'Choose your field' },
  { path: '', canMatch: [fieldChosenGuard], children: appRoutes },
  { path: '**', redirectTo: '' },
];
