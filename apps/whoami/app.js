/* Who am I - shows owner, telephone, email and address.
 * The details are stored in whoami.json and are set in the App Loader
 * (via "Customize" when installing, or later under "My Apps").
 * Press the button to show the next entry.
 */
{
  const settings = Object.assign({
    Owner: "",
    Telephone: "",
    Email: "",
    Address: ""
  }, require("Storage").readJSON("whoami.json", true) || {});

  const pages = [
    ["Owner", /*LANG*/"Owner", /*LANG*/"unknown"],
    ["Telephone", /*LANG*/"Telephone", /*LANG*/"no phone"],
    ["Email", /*LANG*/"Email", /*LANG*/"no email"],
    ["Address", /*LANG*/"Address", /*LANG*/"no address"]
  ];

  let page = 0;
  const show = () => {
    const p = pages[page];
    E.showMessage(settings[p[0]] || p[2], p[1]);
  };

  Bangle.setUI({
    mode: "custom",
    btn: () => {
      page = (page + 1) % pages.length;
      show();
    }
  });
  show();
}
