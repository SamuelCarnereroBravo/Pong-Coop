export function populateProfilePicker(select, profiles, preferredName) {
  select.replaceChildren();
  profiles.forEach((profile) => {
    const option = document.createElement('option');
    option.value = profile.name;
    option.textContent = profile.name;
    option.style.color = profile.color;
    select.append(option);
  });
  if (preferredName && profiles.some((profile) => profile.name === preferredName)) {
    select.value = preferredName;
  }
}
