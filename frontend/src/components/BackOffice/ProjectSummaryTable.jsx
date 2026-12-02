import { Box, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material';

export function DetailRow({ label, value }) {
  return <TableRow>
    <TableCell component="th" scope="row" sx={{ width: '40%', color: 'text.secondary', fontWeight: 500 }}>{label}</TableCell>
    <TableCell sx={{ color: '#0B3A63', fontWeight: 650, fontVariantNumeric: 'tabular-nums' }}>{value === '' || value == null ? '-' : value}</TableCell>
  </TableRow>;
}

export default function ProjectSummaryTable({ children }) {
  return <Box sx={{ minWidth: 0, alignSelf: 'start', border: '1px solid #E2E8F0', borderRadius: '10px', overflow: 'hidden', bgcolor: '#fff' }}>
    <Typography component="h3" sx={{ m: 0, px: 2, py: 1.75, fontSize: '0.9375rem', fontWeight: 750 }}>Project summary</Typography>
    <TableContainer>
      <Table size="small" aria-label="Project summary" sx={{ width: '100%', tableLayout: 'fixed',
        '& th, & td': { px: { xs: 1.5, sm: 2 }, py: 1.25, verticalAlign: 'top', fontSize: '0.8125rem', lineHeight: 1.6, whiteSpace: 'normal', overflowWrap: 'anywhere', wordBreak: 'normal', borderColor: '#EDF1F5' },
        '& tbody tr:nth-of-type(even)': { bgcolor: '#F8FAFC' }, '& tbody tr:last-child > *': { borderBottom: 0 }
      }}>
        <TableHead><TableRow><TableCell sx={{ width: '40%' }}>Field</TableCell><TableCell>Details</TableCell></TableRow></TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  </Box>;
}
