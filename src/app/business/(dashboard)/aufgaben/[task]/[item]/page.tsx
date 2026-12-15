import { TaskItemPage } from '@/areas/business/TaskItemPage';

type Props = {
  params: Promise<{ task: string; item: string }>;
  searchParams: Promise<{ foto?: string | string[] }>;
};

export default async function Page({ params, searchParams }: Props) {
  const [{ task, item }, { foto }] = await Promise.all([params, searchParams]);
  // ?foto=fehler: neues Gericht gespeichert, Foto aber nicht (siehe RecipeEditor)
  return <TaskItemPage taskId={task} slug={item} photoFailed={foto === 'fehler'} />;
}
