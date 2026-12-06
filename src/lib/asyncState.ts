export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading'; previous?: T }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error; previous?: T };

export const isLoadingState = <T>(state: AsyncState<T>): boolean =>
  state.status === 'loading' || state.status === 'idle';
