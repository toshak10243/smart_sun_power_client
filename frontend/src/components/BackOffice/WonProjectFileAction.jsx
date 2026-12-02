import { useEffect, useState } from 'react';
import { Alert, Box, Button, CircularProgress } from '@mui/material';
import { getWebLeadFile } from '../../services/webWorkflowService';
import WebFileWorkspace from './WebFileWorkspace';

export default function WonProjectFileAction({ lead, onCreate, refreshKey }) {
  const [state, setState] = useState({ status: 'loading' });
  const [retry, setRetry] = useState(0);
  const [view, setView] = useState(false);
  useEffect(() => {
    if (lead?.status !== 'Won') return;
    let active = true;
    setState({ status: 'loading' });
    getWebLeadFile(lead.id).then(result => {
      if (active) setState({ status: 'exists', file: result.file });
    }).catch(error => {
      if (!active) return;
      setState(error.response?.status === 404 ? { status: 'missing' } : { status: 'error', message: error.response?.data?.message || 'Unable to check project file. Please retry.' });
    });
    return () => { active = false; };
  }, [lead?.id, lead?.status, refreshKey, retry]);
  if (lead?.status !== 'Won') return null;
  return <Box sx={{ mt: 1.5, mb: 1.5 }}>
    {state.status === 'error' ? <Alert severity="error" action={<Button onClick={() => setRetry(value => value + 1)}>Retry</Button>}>{state.message}</Alert> :
      <Button fullWidth variant="contained" disabled={state.status === 'loading'} startIcon={state.status === 'loading' ? <CircularProgress size={16} /> : undefined}
        onClick={() => state.status === 'missing' ? onCreate() : setView(true)} sx={{ textTransform: 'none', minHeight: 40, backgroundColor: '#005BAC' }}>
        {state.status === 'loading' ? 'Checking project file...' : state.status === 'missing' ? 'Create Project File' : 'View Project File / Payments'}
      </Button>}
    {view && <WebFileWorkspace open onClose={() => setView(false)} leadId={lead.id} onChanged={() => setRetry(value => value + 1)} />}
  </Box>;
}
