// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QuickPrayer } from '../src/ui/QuickPrayer';
const { run } = vi.hoisted(() => ({ run: vi.fn() }));
vi.mock('../src/ui/context', () => ({
  useSteward: () => ({ data: { settings: { timer: null } }, busy: false, run }),
}));
afterEach(cleanup);
describe('quick prayer logging', () => {
  it('guards duplicate submissions and clears minutes only after successful saving', async () => {
    let finish!: (ok: boolean) => void;
    run.mockImplementation(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    render(<QuickPrayer rosary={null} elapsed={0} minutesToday={0} onFinish={async () => {}} />);
    fireEvent.change(screen.getByLabelText('Minutes prayed'), { target: { value: '12' } });
    const form = screen.getByRole('form');
    fireEvent.submit(form);
    fireEvent.submit(form);
    expect(run).toHaveBeenCalledTimes(1);
    finish(true);
    await waitFor(() =>
      expect((screen.getByLabelText('Minutes prayed') as HTMLInputElement).value).toBe(''),
    );
  });
  it('preserves the entry if storage fails and rejects fractional minutes', async () => {
    run.mockReset();
    run.mockResolvedValue(false);
    render(<QuickPrayer rosary={null} elapsed={0} minutesToday={0} onFinish={async () => {}} />);
    fireEvent.change(screen.getByLabelText('Minutes prayed'), { target: { value: '7' } });
    fireEvent.submit(screen.getByRole('form'));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Log prayer' }).hasAttribute('disabled')).toBe(
        false,
      ),
    );
    expect((screen.getByLabelText('Minutes prayed') as HTMLInputElement).value).toBe('7');
    fireEvent.change(screen.getByLabelText('Minutes prayed'), { target: { value: '1.5' } });
    fireEvent.submit(screen.getByRole('form'));
    expect(screen.getByRole('alert').textContent).toContain('whole minutes');
    expect(run).toHaveBeenCalledTimes(1);
  });
});
