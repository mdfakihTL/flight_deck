import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { serverActivity, serverBack, serverBuild, serverCode, serverDetail, serverQuestion, serverRelease, serverStory } from './deliveryFixtures';
import { at, ONE, server, setDepth, toastSays } from './deliveryTestKit';

/** Yes and no are chosen first and sent with a second press, and a decision that was not meant can be taken back. */

afterEach(() => {
  vi.unstubAllGlobals();
  setDepth('simple');
});

const deciding = (over: Record<string, unknown> = {}) => serverDetail({ yourTurn: true, ...over }, { decide: true });

describe('no decision with one careless press', () => {
  it('starts with nothing chosen and no button that sends', async () => {
    server({ [`GET ${ONE}`]: { request: deciding() } });
    at('/delivery/REQ-1001');
    const form = within(await screen.findByTestId('live-decide'));
    const choices = form.getAllByRole('radio');
    expect(choices.map((c) => c.getAttribute('aria-checked') ?? (c as HTMLInputElement).checked)).toEqual([false, false]);
    expect(form.getByTestId('live-pick-approve')).toHaveTextContent('Approve the BRD');
    expect(form.getByTestId('live-pick-changes')).toHaveTextContent('Ask for changes');
    for (const id of ['live-approve', 'live-changes', 'live-needs-design']) expect(form.queryByTestId(id), id).toBeNull();
    expect(form.queryByRole('textbox')).toBeNull();
  });

  it('shows only the button for what was chosen, and keeps the words when the mind changes', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: deciding() }, [`POST ${ONE}/decide`]: { request: serverDetail({ stage: 'analyse' }) } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-pick-approve'));
    expect(screen.getByTestId('live-approve')).toHaveTextContent('Approve the BRD');
    expect(screen.queryByTestId('live-changes')).toBeNull();
    // Words next to an approval change nothing, and the page says so where they are typed.
    fireEvent.change(screen.getByLabelText(/^Note \(optional\)/), { target: { value: 'Add the hostel fees' } });
    expect(screen.getByTestId('live-decide')).toHaveTextContent('Nobody changes the BRD because of it');
    fireEvent.click(screen.getByTestId('live-pick-changes'));
    expect(screen.queryByTestId('live-approve')).toBeNull();
    expect(screen.getByLabelText('What should change?')).toHaveValue('Add the hostel fees');
    fireEvent.click(screen.getByTestId('live-changes'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/decide`, body: { doc: 'brd', version: 1, approve: false, note: 'Add the hostel fees' } }]));
  });

  it('says what an approval leads to, with and without a design', async () => {
    server({ [`GET ${ONE}`]: { request: deciding() } });
    at('/delivery/REQ-1001');
    const card = await screen.findByTestId('live-pick-approve');
    expect(card).toHaveTextContent('The Architecture agent starts on the design.');
    fireEvent.click(card);
    fireEvent.click(screen.getByTestId('live-needs-design'));
    expect(card).toHaveTextContent('POA splits it into stories.');
  });

  it('holds for the readback, the code and the result too', async () => {
    const readback = serverQuestion('9', { kind: 'readback', options: [{ label: 'Write the architecture', description: '', recommended: true }, { label: 'Change something first', description: '', recommended: false }] });
    server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'interview', yourTurn: true, questions: [readback] }, { answer: true }) } });
    const first = at('/delivery/REQ-1001');
    await screen.findByTestId('live-readback');
    for (const id of ['live-readback-write', 'live-readback-change']) expect(screen.queryByTestId(id), id).toBeNull();
    first.unmount();

    server({ [`GET ${ONE}`]: { request: serverBuild({ code: [serverCode({ canDecide: true })] }) } });
    const second = at('/delivery/REQ-1001');
    await screen.findByTestId('code-review');
    for (const id of ['code-approve', 'code-changes']) expect(screen.queryByTestId(id), id).toBeNull();
    second.unmount();

    server({ [`GET ${ONE}`]: { request: serverRelease({ yourTurn: true }, { release: true }) } });
    at('/delivery/REQ-1001');
    await screen.findByTestId('release-decide');
    for (const id of ['release-accept', 'release-send-back']) expect(screen.queryByTestId(id), id).toBeNull();
  });
});

describe('going back a step', () => {
  const approved = (over: Record<string, unknown> = {}) => serverDetail({ stage: 'interview', back: [serverBack()], ...over });

  it('takes a mistaken approval back, and the request waits for the decision again', async () => {
    const sent = server({ [`GET ${ONE}`]: { request: approved() }, [`POST ${ONE}/back`]: { request: deciding() } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-back')).toHaveTextContent('Rohan approved the BRD');
    fireEvent.click(screen.getByTestId('live-back-open'));
    const dialog = within(await screen.findByRole('dialog'));
    expect(dialog.getByTestId('back-drops')).toHaveTextContent('Nothing is lost.');
    expect(dialog.queryByRole('radio')).toBeNull();
    fireEvent.click(dialog.getByTestId('back-go'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/back`, body: { to: 'brd_review', seen: '2', note: '' } }]));
    expect(await screen.findByTestId('live-pick-changes')).toBeInTheDocument();
    expect(toastSays('The BRD waits for a decision again.')).toBe(true);
    expect(screen.queryByTestId('live-back')).toBeNull();
  });

  it('names what is set aside, and wants a reason when somebody’s work goes with it', async () => {
    const back = [serverBack({ to: 'design_review', label: 'Approve the architecture', by: 'Farah', drops: ['2 stories, with the test plan and the release plan', 'the work on S1, which has started'], keeps: ['the approved BRD'], needsReason: true }), serverBack({ drops: ['the architecture, version 1, which was approved'], needsReason: true })];
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ back }) }, [`POST ${ONE}/back`]: { request: deciding() } });
    at('/delivery/REQ-1001');
    expect(await screen.findByTestId('live-back')).toHaveTextContent('Farah approved the architecture');
    fireEvent.click(screen.getByTestId('live-back-open'));
    const dialog = within(await screen.findByRole('dialog'));
    // The nearest step is chosen; a further one takes a press.
    expect(dialog.getByRole('radio', { name: /Approve the architecture/ })).toBeChecked();
    expect(dialog.getByTestId('back-drops')).toHaveTextContent('The work on S1, which has started');
    expect(dialog.getByTestId('back-keeps')).toHaveTextContent('The approved BRD');
    expect(dialog.getByTestId('back-go')).toBeDisabled();
    fireEvent.click(dialog.getByRole('radio', { name: /Approve the BRD/ }));
    expect(dialog.getByTestId('back-drops')).toHaveTextContent('The architecture, version 1, which was approved');
    fireEvent.change(dialog.getByTestId('back-why'), { target: { value: 'The BRD misses the hostel fees.' } });
    fireEvent.click(dialog.getByTestId('back-go'));
    await waitFor(() => expect(sent[0]?.body).toEqual({ to: 'brd_review', seen: '2', note: 'The BRD misses the hostel fees.' }));
  });

  it('sends what the page showed when the dialog opened, closes on a refusal and keeps the reason', async () => {
    let looks = 0;
    const later = { ...(serverActivity[0] as object), id: 9, name: 'Kabir', text: 'Answered 1 question.' };
    const sent = server({
      [`GET ${ONE}`]: () => { looks += 1; return { request: approved(looks > 1 ? { activity: [...serverActivity, later] } : {}) }; },
      [`POST ${ONE}/back`]: { fail: 409, code: 'stale', message: 'Kabir did something here since you opened this.' },
    });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-back-open'));
    fireEvent.change(await screen.findByTestId('back-why'), { target: { value: 'Wrong button' } });
    fireEvent.click(screen.getByTestId('back-go'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(toastSays('Kabir did something here since you opened this.')).toBe(true);
    await waitFor(() => expect(looks).toBe(2));
    fireEvent.click(screen.getByTestId('live-back-open'));
    expect(await screen.findByTestId('back-why')).toHaveValue('Wrong button');
    fireEvent.click(screen.getByTestId('back-go'));
    await waitFor(() => expect(sent.map((s) => (s.body as { seen: string }).seen)).toEqual(['2', '9']));
  });

  describe('when the request moves on under the open dialog', () => {
    beforeEach(() => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'], shouldAdvanceTime: true }));
    afterEach(() => void vi.useRealTimers());
    const look = () => act(async () => void (await vi.advanceTimersByTimeAsync(60_000)));

    it('never swaps the step that was chosen for another one', async () => {
      let now = approved({ stage: 'design', back: [serverBack({ to: 'interview', label: 'Design questions', by: 'Kabir' }), serverBack()] });
      const sent = server({ [`GET ${ONE}`]: () => ({ request: now }) });
      at('/delivery/REQ-1001');
      fireEvent.click(await screen.findByTestId('live-back-open'));
      expect(await screen.findByTestId('back-go')).toHaveTextContent('Design questions');
      now = approved({ stage: 'design_review', back: [serverBack({ drops: ['the architecture, version 1'] })] });
      await look();
      expect(screen.getByTestId('back-moved')).toHaveTextContent('moved on while you were looking');
      expect(screen.queryByTestId('back-go')).toBeNull();
      fireEvent.click(within(screen.getByRole('dialog')).getByText('Close'));
      fireEvent.click(screen.getByTestId('live-back-open'));
      expect(await screen.findByTestId('back-go')).toHaveTextContent('Approve the BRD');
      expect(sent).toEqual([]);
    });

    it('does not open again by itself', async () => {
      let now = approved();
      server({ [`GET ${ONE}`]: () => ({ request: now }) });
      at('/delivery/REQ-1001');
      fireEvent.click(await screen.findByTestId('live-back-open'));
      now = approved({ back: [] });
      await look();
      fireEvent.click(within(screen.getByRole('dialog')).getByText('Close'));
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
      now = approved();
      await look();
      expect(screen.getByTestId('live-back')).toBeInTheDocument();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });

  it('gives the keyboard back: to the button after “Never mind”, to the request after going back', async () => {
    server({ [`GET ${ONE}`]: { request: approved() }, [`POST ${ONE}/back`]: { request: deciding() } });
    at('/delivery/REQ-1001');
    fireEvent.click(await screen.findByTestId('live-back-open'));
    fireEvent.click(await screen.findByText('Never mind'));
    expect(screen.getByTestId('live-back-open')).toHaveFocus();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(screen.getByTestId('live-back-open'));
    fireEvent.click(await screen.findByTestId('back-go'));
    await waitFor(() => expect(screen.getByTestId('live-now')).toHaveFocus());
  });

  it('is not there for others, nor with an older server', async () => {
    server({ [`GET ${ONE}`]: { request: serverDetail({ stage: 'interview' }) } });
    at('/delivery/REQ-1001');
    await screen.findByTestId('live-now');
    expect(screen.queryByTestId('live-back')).toBeNull();
  });

  it('takes the approval of code back', async () => {
    const code = [serverCode({ ref: 'S3', status: 'approved', decidedBy: 'Farah', canTakeBack: true })];
    const sent = server({ [`GET ${ONE}`]: { request: serverBuild({ code }) }, [`POST ${ONE}/code/back`]: { request: serverBuild({ code: [serverCode({ ref: 'S3', canDecide: true })] }) } });
    at('/delivery/REQ-1001');
    const row = (await screen.findAllByTestId('live-story')).find((s) => s.getAttribute('data-ref') === 'S3') as HTMLElement;
    fireEvent.click(within(row).getByRole('button', { name: /Story S3/ }));
    fireEvent.click(within(row).getByTestId('code-back'));
    await waitFor(() => expect(sent).toEqual([{ url: `${ONE}/code/back`, body: { ref: 'S3', version: 1 } }]));
  });

  it('keeps stories that were set aside out of the way', async () => {
    server({ [`GET ${ONE}`]: { request: serverBuild({ stories: [serverStory('S1', 'removed'), serverStory('S2', 'removed'), serverStory('S3', 'todo')], storyCount: { done: 0, total: 1 } }) } });
    at('/delivery/REQ-1001');
    const folded = await screen.findByTestId('live-stories-removed');
    expect(folded).not.toHaveAttribute('open');
    expect(within(folded).getByText('2 stories that were set aside')).toBeInTheDocument();
    expect(within(folded).getAllByTestId('live-story').map((s) => s.getAttribute('data-ref'))).toEqual(['S1', 'S2']);
  });
});
