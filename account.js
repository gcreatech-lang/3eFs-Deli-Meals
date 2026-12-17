document.documentElement.classList.remove("no-js");

const setupNotice = document.getElementById("account-setup-notice");
const accountForms = [...document.querySelectorAll(".account-card form")];
const signinStatus = document.getElementById("signin-status");
const signupStatus = document.getElementById("signup-status");
const resetStatus = document.getElementById("reset-status");
const newPasswordStatus = document.getElementById("new-password-status");
const newPasswordForm = document.getElementById("new-password-form");
const googleAuthButtons = [...document.querySelectorAll("[data-google-auth]")];
const accountTabs = [...document.querySelectorAll("[data-account-tab]")];
const signinPanel = document.getElementById("signin-panel");
const signupPanel = document.getElementById("signup-panel");
const accountFormTitle = document.getElementById("account-form-title");
const accountFormDescription = document.getElementById("account-form-description");
const deliSupabase = window.deliSupabase;

function setFormStatus(element, message) {
  if (element) element.textContent = message;
}

function setAccountMode(mode, moveFocus = false) {
  const isSignup = mode === "signup";
  accountTabs.forEach(tab => {
    const isSelected = tab.dataset.accountTab === mode;
    tab.setAttribute("aria-selected", String(isSelected));
    tab.tabIndex = isSelected ? 0 : -1;
    if (isSelected && moveFocus) tab.focus();
  });
  signinPanel.hidden = isSignup;
  signupPanel.hidden = !isSignup;
  accountFormTitle.textContent = isSignup ? "Join the table" : "Welcome back";
  accountFormDescription.textContent = isSignup
    ? "Create your account and keep all your 3eFs favourites in one place."
    : "Sign in to pick up where you left off.";
}

accountTabs.forEach(tab => {
  tab.addEventListener("click", () => setAccountMode(tab.dataset.accountTab));
  tab.addEventListener("keydown", event => {
    let nextMode;
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      nextMode = tab.dataset.accountTab === "signin" ? "signup" : "signin";
    } else if (event.key === "Home") {
      nextMode = "signin";
    } else if (event.key === "End") {
      nextMode = "signup";
    }
    if (nextMode) {
      event.preventDefault();
      setAccountMode(nextMode, true);
    }
  });
});

async function submitAccountForm(form, statusElement, action) {
  const submitButton = form.querySelector('button[type="submit"]');
  setFormStatus(statusElement, "");
  submitButton.disabled = true;
  try {
    await action();
  } catch (error) {
    console.error("Account action failed:", error);
    setFormStatus(statusElement, error instanceof Error ? error.message : "The account request failed. Please try again.");
  } finally {
    submitButton.disabled = false;
  }
}

async function routeSignedInUser(user, statusElement) {
  const { data: profile, error } = await deliSupabase
    .from("profiles")
    .select("role,display_name")
    .eq("id", user.id)
    .single();

  if (error) {
    throw new Error(`Your profile could not be loaded: ${error.message}`);
  }
  const metadataName = user.user_metadata?.full_name || user.user_metadata?.name;
  const displayName = typeof metadataName === "string" ? metadataName.trim().slice(0, 100) : "";
  if (!profile.display_name && displayName) {
    const { error: updateError } = await deliSupabase
      .from("profiles")
      .update({ display_name: displayName })
      .eq("id", user.id);
    if (updateError) {
      throw new Error(`Your profile name could not be saved: ${updateError.message}`);
    }
  }
  if (profile.role === "super_admin") {
    window.location.assign("admin-dashboard.html");
  } else if (profile.role === "customer") {
    window.location.assign("customer-dashboard.html");
  } else {
    setFormStatus(statusElement, "This account has an unsupported access role. Please contact 3eFs support.");
  }
}

if (!deliSupabase) {
  setupNotice.hidden = false;
  setupNotice.textContent = window.deliSupabaseError || "Account services are not configured.";
  accountForms.forEach(form => {
    form.querySelector('button[type="submit"]').disabled = true;
  });
  googleAuthButtons.forEach(button => {
    button.disabled = true;
  });
} else {
  setupNotice.hidden = true;

  const recoveryHash = new URLSearchParams(window.location.hash.slice(1));
  const authReturnError = new URLSearchParams(window.location.search).get("error_description")
    || recoveryHash.get("error_description");
  if (authReturnError) {
    setFormStatus(signinStatus, authReturnError);
  }
  if (recoveryHash.get("type") === "recovery") {
    newPasswordForm.hidden = false;
  }

  deliSupabase.auth.onAuthStateChange(event => {
    if (event === "PASSWORD_RECOVERY") {
      newPasswordForm.hidden = false;
      document.getElementById("new-password").focus();
    }
  });

  deliSupabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      setupNotice.hidden = false;
      setupNotice.textContent = `Your sign-in state could not be checked: ${error.message}`;
      return;
    }
    if (data.session && recoveryHash.get("type") !== "recovery") {
      routeSignedInUser(data.session.user, signinStatus).catch(error => {
        console.error("Could not route signed-in account:", error);
        setFormStatus(signinStatus, error.message);
      });
    }
  }).catch(error => {
    console.error("Could not read the sign-in state:", error);
    setupNotice.hidden = false;
    setupNotice.textContent = "Your sign-in state could not be checked. Please reload and try again.";
  });

  googleAuthButtons.forEach(button => {
    button.addEventListener("click", async () => {
      const statusElement = button.dataset.googleAuth === "signup" ? signupStatus : signinStatus;
      googleAuthButtons.forEach(googleButton => {
        googleButton.disabled = true;
      });
      setFormStatus(statusElement, "");
      try {
        const { error } = await deliSupabase.auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: new URL("account.html", window.location.href).href }
        });
        if (error) throw new Error(error.message);
      } catch (error) {
        console.error("Google authentication failed:", error);
        setFormStatus(statusElement, error instanceof Error ? error.message : "Google authentication failed. Please try again.");
        googleAuthButtons.forEach(googleButton => {
          googleButton.disabled = false;
        });
      }
    });
  });

  document.getElementById("signin-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    submitAccountForm(form, signinStatus, async () => {
      const { data, error } = await deliSupabase.auth.signInWithPassword({
        email: String(formData.get("email")).trim(),
        password: String(formData.get("password"))
      });
      if (error) throw new Error(error.message);
      await routeSignedInUser(data.user, signinStatus);
    });
  });

  document.getElementById("signup-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    submitAccountForm(form, signupStatus, async () => {
      const { data, error } = await deliSupabase.auth.signUp({
        email: String(formData.get("email")).trim(),
        password: String(formData.get("password")),
        options: {
          data: { display_name: String(formData.get("display_name")).trim() },
          emailRedirectTo: new URL("account.html", window.location.href).href
        }
      });
      if (error) throw new Error(error.message);
      if (data.session) {
        await routeSignedInUser(data.user, signupStatus);
      } else {
        setFormStatus(signupStatus, "Account created. Check your email to verify your address, then sign in here.");
      }
    });
  });

  document.getElementById("password-reset-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    submitAccountForm(form, resetStatus, async () => {
      const { error } = await deliSupabase.auth.resetPasswordForEmail(
        String(formData.get("email")).trim(),
        { redirectTo: new URL("account.html", window.location.href).href }
      );
      if (error) throw new Error(error.message);
      setFormStatus(resetStatus, "If an account exists for that email, a password reset link is on its way.");
    });
  });

  newPasswordForm.addEventListener("submit", event => {
    event.preventDefault();
    const formData = new FormData(newPasswordForm);
    submitAccountForm(newPasswordForm, newPasswordStatus, async () => {
      const { error } = await deliSupabase.auth.updateUser({ password: String(formData.get("password")) });
      if (error) throw new Error(error.message);
      newPasswordForm.reset();
      newPasswordForm.hidden = true;
      window.history.replaceState(null, "", window.location.pathname);
      setFormStatus(signinStatus, "Your password was updated. Sign in with your new password.");
    });
  });
}
