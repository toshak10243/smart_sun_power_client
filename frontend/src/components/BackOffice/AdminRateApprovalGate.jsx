import React, { useState, useEffect } from "react";
import {
  Box,
  Typography,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  Button,
  Stack,
  CircularProgress,
  Alert,
  Collapse,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
} from "@mui/material";
import {
  PriceCheckRounded as RateIcon,
  CheckCircleOutlineRounded as ApproveIcon,
  PauseCircleOutlineRounded as HoldIcon,
  CancelOutlined as CancelIcon,
  KeyboardArrowDownRounded as DownIcon,
  KeyboardArrowUpRounded as UpIcon,
  RefreshRounded as RefreshIcon,
  WbSunnyRounded as SunIcon,
  BoltRounded as BoltIcon,
  AssignmentRounded as ModIcon,
} from "@mui/icons-material";
import { getMyQueue, updateRateApproval } from "../../services/projectFileService";
import RemarkValidationModal from "./RemarkValidationModal";

export default function AdminRateApprovalGate() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [expanded, setExpanded] = useState(true);
  const [filterView, setFilterView] = useState("pending"); // "pending" | "all"

  // Remark & Confirm Modals
  const [remarkModalOpen, setRemarkModalOpen] = useState(false);
  const [confirmApproveOpen, setConfirmApproveOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [pendingAction, setPendingAction] = useState("");
  const [actionLoading, setActionLoading] = useState(false);

  const loadData = async () => {
    try {
      setLoading(true);
      setErrorMsg("");
      const res = await getMyQueue();
      setFiles(res.files || []);
    } catch (err) {
      console.error(err);
      setErrorMsg(err.response?.data?.message || err.message || "Failed to load rate approval queue");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const pendingFiles = files.filter(
    (f) => !f.rate_approval_status || f.rate_approval_status === "Pending" || f.rate_approval_status === "On Hold"
  );

  const displayedFiles = filterView === "pending" ? pendingFiles : files;

  const handleActionClick = (file, action) => {
    setSelectedFile(file);
    setPendingAction(action);
    if (action === "Approve") {
      setConfirmApproveOpen(true);
    } else {
      setRemarkModalOpen(true);
    }
  };

  const executeRateApproval = async (file, action, remarks = "") => {
    try {
      setActionLoading(true);
      await updateRateApproval(file.id, {
        action,
        remarks,
      });
      setRemarkModalOpen(false);
      setConfirmApproveOpen(false);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || err.message || "Rate action failed");
    } finally {
      setActionLoading(false);
    }
  };

  const handleRemarkSubmit = (remarksText) => {
    if (!selectedFile || !pendingAction) return;
    executeRateApproval(selectedFile, pendingAction, remarksText);
  };

  return (
    <Box sx={{ px: { xs: 2, md: 3.5 }, mb: 3 }}>
      <Paper
        elevation={0}
        sx={{
          borderRadius: 3,
          border: "1.5px solid",
          borderColor: pendingFiles.length > 0 ? "#F59E0B" : "#E2E8F0",
          bgcolor: "#FFFFFF",
          overflow: "hidden",
        }}
      >
        {/* Card Header */}
        <Box
          sx={{
            p: 2,
            bgcolor: pendingFiles.length > 0 ? "#FFFBEB" : "#F8FAFC",
            borderBottom: expanded ? "1px solid #E2E8F0" : "none",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 1.5,
          }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Box
              sx={{
                p: 1,
                bgcolor: pendingFiles.length > 0 ? "#FEF3C7" : "#E2E8F0",
                color: pendingFiles.length > 0 ? "#D97706" : "#475569",
                borderRadius: 2,
                display: "flex",
              }}
            >
              <RateIcon />
            </Box>
            <Box>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" fontWeight={800} color="#0B3A63">
                  Super Admin Initial Rate Approval Gate (Pawan Ji)
                </Typography>
                <Chip
                  size="small"
                  label={
                    pendingFiles.length > 0
                      ? `${pendingFiles.length} Awaiting Approval`
                      : "All Rates Approved ✓"
                  }
                  color={pendingFiles.length > 0 ? "warning" : "success"}
                  sx={{ fontWeight: 700 }}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                Verify salesperson booking price, subsidy breakup & documents before dispatching to pipeline
              </Typography>
            </Box>
          </Stack>

          <Stack direction="row" spacing={1} alignItems="center">
            <Button
              size="small"
              variant={filterView === "pending" ? "contained" : "outlined"}
              color="warning"
              onClick={() => setFilterView("pending")}
              sx={{ fontWeight: 700, fontSize: "0.75rem", height: 28 }}
            >
              Pending ({pendingFiles.length})
            </Button>
            <Button
              size="small"
              variant={filterView === "all" ? "contained" : "outlined"}
              onClick={() => setFilterView("all")}
              sx={{ fontWeight: 700, fontSize: "0.75rem", height: 28 }}
            >
              All Files ({files.length})
            </Button>
            <IconButton size="small" onClick={loadData} title="Refresh">
              <RefreshIcon fontSize="small" />
            </IconButton>
            <IconButton size="small" onClick={() => setExpanded(!expanded)}>
              {expanded ? <UpIcon /> : <DownIcon />}
            </IconButton>
          </Stack>
        </Box>

        {/* Collapsible Content */}
        <Collapse in={expanded}>
          {errorMsg && <Alert severity="error" sx={{ m: 2, borderRadius: 2 }}>{errorMsg}</Alert>}

          <TableContainer>
            <Table size="small">
              <TableHead sx={{ bgcolor: "#F8FAFC" }}>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>File Number</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Customer Name</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Property & Discom</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Solar Capacity</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Total Deal Amount</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Rate Status</TableCell>
                  <TableCell sx={{ fontWeight: 700, textAlign: "right" }}>Rate Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                      <CircularProgress size={26} />
                    </TableCell>
                  </TableRow>
                ) : displayedFiles.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                      <Typography variant="body2" color="text.secondary" fontWeight={600}>
                        {filterView === "pending"
                          ? "✓ No files pending initial rate approval. Great job!"
                          : "No files found."}
                      </Typography>
                    </TableCell>
                  </TableRow>
                ) : (
                  displayedFiles.map((file) => {
                    const status = file.rate_approval_status || "Pending";
                    const isApproved = status === "Approved";
                    const totalKw = (
                      Number(file.kw_with_subsidy || 0) + Number(file.kw_without_subsidy || 0)
                    ).toFixed(1);

                    return (
                      <TableRow key={file.id} hover>
                        <TableCell>
                          <Stack direction="row" spacing={0.8} alignItems="center" flexWrap="wrap" sx={{ mb: 0.3 }}>
                            <Typography variant="body2" fontWeight={700} color="#0B3A63">
                              {file.file_number}
                            </Typography>
                            {file.is_in_modification || file.modification_type === "Load Extension" ? (
                              <Chip
                                size="small"
                                icon={<BoltIcon sx={{ fontSize: "13px !important", color: "#B45309 !important" }} />}
                                label={file.extended_load_kw ? `Load File (+${file.extended_load_kw} kW)` : "Load File"}
                                sx={{ height: 20, fontSize: "0.68rem", fontWeight: 800, bgcolor: "#FEF3C7", color: "#B45309", border: "1px solid #FCD34D" }}
                              />
                            ) : file.modification_type === "Name Transfer" ? (
                              <Chip
                                size="small"
                                icon={<ModIcon sx={{ fontSize: "13px !important", color: "#7C3AED !important" }} />}
                                label="Name Transfer File"
                                sx={{ height: 20, fontSize: "0.68rem", fontWeight: 800, bgcolor: "#EDE9FE", color: "#7C3AED", border: "1px solid #DDD6FE" }}
                              />
                            ) : (
                              <Chip
                                size="small"
                                icon={<SunIcon sx={{ fontSize: "13px !important", color: "#15803D !important" }} />}
                                label={`Solar File (${file.solar_capacity || 3} kW)`}
                                sx={{ height: 20, fontSize: "0.68rem", fontWeight: 800, bgcolor: "#DCFCE7", color: "#15803D", border: "1px solid #86EFAC" }}
                              />
                            )}
                          </Stack>
                          <Typography variant="caption" color="text.secondary">
                            Stage {file.current_stage}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>{file.customer_name}</Typography>
                          <Typography variant="caption" color="text.secondary">{file.phone_number}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">
                            <b>{file.property_type || "House"}</b> • {file.connection_category || "DS"}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {file.aen_office} • K-No: {file.k_number}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={700} color="#2563EB">
                            {totalKw} kW Total
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            Sub: {file.kw_with_subsidy} kW • Non-Sub: {file.kw_without_subsidy || 0} kW
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={800} color="#16A34A">
                            ₹ {Number(file.total_project_cost || 0).toLocaleString("en-IN")}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            size="small"
                            label={status}
                            color={
                              status === "Approved"
                                ? "success"
                                : status === "On Hold"
                                ? "warning"
                                : status === "Rejected"
                                ? "error"
                                : "info"
                            }
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell align="right">
                          <Stack direction="row" spacing={1} justifyContent="flex-end" alignItems="center" sx={{ flexWrap: "nowrap" }}>
                            {!isApproved ? (
                              <>
                                <Button
                                  size="small"
                                  variant="contained"
                                  startIcon={<ApproveIcon sx={{ fontSize: "16px !important", color: "#FFFFFF !important" }} />}
                                  onClick={() => handleActionClick(file, "Approve")}
                                  sx={{
                                    height: 32,
                                    px: 1.8,
                                    fontWeight: 700,
                                    fontSize: "0.78rem",
                                    borderRadius: "7px",
                                    textTransform: "none",
                                    whiteSpace: "nowrap",
                                    backgroundColor: "#16A34A !important",
                                    color: "#FFFFFF !important",
                                    boxShadow: "0 2px 4px rgba(22, 163, 74, 0.25)",
                                    "&:hover": { backgroundColor: "#15803D !important" },
                                  }}
                                >
                                  Approve Rate
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<HoldIcon sx={{ fontSize: "16px !important" }} />}
                                  onClick={() => handleActionClick(file, "Hold")}
                                  sx={{
                                    height: 32,
                                    px: 1.5,
                                    fontWeight: 700,
                                    fontSize: "0.78rem",
                                    borderRadius: "7px",
                                    textTransform: "none",
                                    whiteSpace: "nowrap",
                                    borderColor: "#F59E0B",
                                    backgroundColor: "#FFFBEB",
                                    color: "#B45309 !important",
                                    "&:hover": { backgroundColor: "#FEF3C7", borderColor: "#D97706" },
                                  }}
                                >
                                  Hold
                                </Button>
                                <Button
                                  size="small"
                                  variant="outlined"
                                  startIcon={<CancelIcon sx={{ fontSize: "16px !important" }} />}
                                  onClick={() => handleActionClick(file, "Cancel")}
                                  sx={{
                                    height: 32,
                                    px: 1.5,
                                    fontWeight: 700,
                                    fontSize: "0.78rem",
                                    borderRadius: "7px",
                                    textTransform: "none",
                                    whiteSpace: "nowrap",
                                    borderColor: "#F87171",
                                    backgroundColor: "#FEF2F2",
                                    color: "#B91C1C !important",
                                    "&:hover": { backgroundColor: "#FEE2E2", borderColor: "#DC2626" },
                                  }}
                                >
                                  Cancel
                                </Button>
                              </>
                            ) : (
                              <Typography variant="caption" sx={{ color: "#16A34A", fontWeight: 700, fontSize: "0.75rem" }}>
                                Rate Approved
                              </Typography>
                            )}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Collapse>
      </Paper>

      {/* 10-Word Remark Enforcement Modal for Hold/Cancel */}
      <RemarkValidationModal
        open={remarkModalOpen}
        onClose={() => setRemarkModalOpen(false)}
        action={pendingAction}
        onSubmit={handleRemarkSubmit}
        loading={actionLoading}
      />

      {/* Step 0 Entry Gate Pop-up Confirmation Dialog for Approve */}
      <Dialog
        open={confirmApproveOpen}
        onClose={() => !actionLoading && setConfirmApproveOpen(false)}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: { sx: { borderRadius: 3, p: 1 } },
        }}
      >
        <DialogTitle sx={{ fontWeight: 800, color: "#0B3A63", pb: 1 }}>
          Confirm File Clearance (Step 0)
        </DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <Typography variant="body2" sx={{ color: "#334155", mb: 2 }}>
            Are you sure you want to approve file <b>{selectedFile?.file_number}</b> for customer <b>{selectedFile?.customer_name}</b>?
          </Typography>
          <Box sx={{ p: 1.5, bgcolor: "#F0FDF4", border: "1px solid #BBF7D0", borderRadius: 2 }}>
            <Typography variant="caption" sx={{ color: "#166534", fontWeight: 700, display: "block" }}>
              AUTOMATIC ROUTING DESTINATION:
            </Typography>
            <Typography variant="body2" sx={{ color: "#15803D", fontWeight: 800 }}>
              {selectedFile?.is_in_modification || (selectedFile?.modification_type && selectedFile?.modification_type !== "None")
                ? "➔ Track 1 (Part B Short Track: File Online — Jitu Ji)"
                : "➔ Track 2, Stage 1 (File Online — Jitu Ji)"}
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: "1px solid #E2E8F0" }}>
          <Button
            onClick={() => setConfirmApproveOpen(false)}
            variant="outlined"
            disabled={actionLoading}
            sx={{ textTransform: "none", fontWeight: 700 }}
          >
            Cancel
          </Button>
          <Button
            onClick={() => executeRateApproval(selectedFile, "Approve")}
            variant="contained"
            disabled={actionLoading}
            startIcon={actionLoading ? <CircularProgress size={16} color="inherit" /> : <ApproveIcon />}
            sx={{
              textTransform: "none",
              fontWeight: 800,
              backgroundColor: "#16A34A",
              "&:hover": { backgroundColor: "#15803D" },
            }}
          >
            {actionLoading ? "Clearing File..." : "Yes — File Cleared"}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
