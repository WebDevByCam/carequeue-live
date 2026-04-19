import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import Button from "@mui/material/Button";
import Link from "next/link";

export default function HomePage() {
  return (
    <Box sx={{ textAlign: "center", py: 8 }}>
      <Typography variant="h4" gutterBottom>
        CareQueue Live
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 4 }}>
        Real-time patient concierge system
      </Typography>
      <Box sx={{ display: "flex", gap: 2, justifyContent: "center" }}>
        <Button component={Link} href="/patient" variant="contained" size="large">
          Patient Intake
        </Button>
        <Button component={Link} href="/staff" variant="outlined" size="large">
          Staff Dashboard
        </Button>
      </Box>
    </Box>
  );
}
