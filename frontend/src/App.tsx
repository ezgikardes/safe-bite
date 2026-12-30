import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Home from "./pages/Home";
import MyTriggers from "./pages/MyTriggers";
import Layout from "./components/Layout";
import Scan from "./pages/Scan";
import { TriggerProvider } from "./context/TriggerProvider";

function App() {
  return (
    <TriggerProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route
              path="/"
              element={<Home />}
            />
            <Route
              path="/my-triggers"
              element={<MyTriggers />}
            />
            <Route
              path="/scan"
              element={<Scan />}
            />
          </Route>
          <Route
            path="*"
            element={
              <Navigate
                to="/"
                replace
              />
            }
          />
        </Routes>
      </BrowserRouter>
    </TriggerProvider>
  );
}

export default App;
