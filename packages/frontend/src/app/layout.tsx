import type { Metadata } from "next";
import { Providers } from "./providers";
import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import Link from "next/link";
import Button from "@mui/material/Button";

export const metadata: Metadata = {
  title: "CareQueue Live",
  description: "Real-time patient concierge queue",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Providers>
          <AppBar position="static" color="default" elevation={0} sx={{ borderBottom: 1, borderColor: "divider" }}>
            <Toolbar variant="dense">
              <Typography
                variant="h6"
                component={Link}
                href="/"
                sx={{ flexGrow: 1, textDecoration: "none", color: "primary.main" }}
              >
                CareQueue Live
              </Typography>
              <Button component={Link} href="/patient" size="small">
                Patient
              </Button>
              <Button component={Link} href="/staff" size="small">
                Staff
              </Button>
            </Toolbar>
          </AppBar>
          <Box component="main">{children}</Box>
        </Providers>
      </body>
    </html>
  );
}
