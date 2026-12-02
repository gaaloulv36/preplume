import { Routes } from '@angular/router';
import { DashboardComponent } from './pages/dashboard/dashboard.component';
import { CardsComponent } from './pages/cards/cards.component';
import { ProblemsComponent } from './pages/problems/problems.component';
import { ProblemDetailComponent } from './pages/problem-detail/problem-detail.component';
import { IlComponent } from './pages/il/il.component';
import { JobMatchComponent } from './pages/job-match/job-match.component';
import { InterviewComponent } from './pages/interview/interview.component';

export const routes: Routes = [
  { path: '', component: DashboardComponent, title: 'Dashboard' },
  { path: 'cards', component: CardsComponent, title: 'Question Bank' },
  { path: 'problems', component: ProblemsComponent, title: 'Problems' },
  { path: 'problems/:id', component: ProblemDetailComponent, title: 'Problem' },
  { path: 'il', component: IlComponent, title: 'IL Explorer' },
  { path: 'job-match', component: JobMatchComponent, title: 'Job Match' },
  { path: 'interview/:id', component: InterviewComponent, title: 'Mock Interview' },
  { path: '**', redirectTo: '' },
];
