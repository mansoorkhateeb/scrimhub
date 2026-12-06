<%@ page contentType="text/html; charset=UTF-8" import="java.sql.*,com.scrimhub.util.Db,java.util.concurrent.atomic.AtomicInteger" %>
<%!
  private final AtomicInteger pageVisits = new AtomicInteger();
  private String esc(Object value) {
    if (value == null) return "";
    return value.toString().replace("&","&amp;").replace("<","&lt;").replace(">","&gt;")
      .replace("\"","&quot;").replace("'","&#39;");
  }
%>
<%
  pageVisits.incrementAndGet();
  Object userId = session.getAttribute("userId");
  boolean admin = false;
  if (userId != null) {
    try (Connection c = Db.connection(); PreparedStatement p = c.prepareStatement("SELECT role FROM users WHERE id=? AND enabled=true")) {
      p.setLong(1, ((Long) userId).longValue());
      try (ResultSet r = p.executeQuery()) { admin = r.next() && "ADMIN".equals(r.getString("role")); }
    }
  }
  if (!admin) { response.setStatus(403); out.println("<h1>Forbidden</h1>"); return; }
  int users=0, teams=0, scrims=0, matches=0;
  try (Connection c = Db.connection()) {
    String[] tables={"users","teams","scrims","matches"};
    int[] totals={0,0,0,0};
    for(int i=0;i<tables.length;i++) try(Statement s=c.createStatement();ResultSet r=s.executeQuery("SELECT count(*) FROM "+tables[i])) { if(r.next()) totals[i]=r.getInt(1); }
    users=totals[0];teams=totals[1];scrims=totals[2];matches=totals[3];
  }
%>
<!doctype html>
<html><head><title>ScrimHub Admin Console</title></head>
<body style="background:#111827;color:#f9fafb;font-family:Arial,sans-serif;padding:32px">
<jsp:include page="header.jspf" />
<main>
  <h2>Database Counts</h2>
  <table border="1" cellpadding="10" cellspacing="0">
    <tr><th>Users</th><th>Teams</th><th>Scrims</th><th>Matches</th></tr>
    <tr><td><%= esc(users) %></td><td><%= esc(teams) %></td><td><%= esc(scrims) %></td><td><%= esc(matches) %></td></tr>
  </table>
  <p>Page visits (declaration): <strong><%= pageVisits.get() %></strong></p>
  <h2>Implicit Objects</h2>
  <ul>
    <li>request method: <%= esc(request.getMethod()) %>, URI: <%= esc(request.getRequestURI()) %>, remote: <%= esc(request.getRemoteAddr()) %></li>
    <li>response status: <%= esc(response.getStatus()) %></li>
    <li>session id: <%= esc(session.getId()) %>, creation: <%= esc(session.getCreationTime()) %>, timeout: <%= esc(session.getMaxInactiveInterval()) %></li>
    <li>application server: <%= esc(application.getServerInfo()) %>, context: <%= esc(application.getContextPath()) %></li>
    <li>config servlet name: <%= esc(config.getServletName()) %></li>
    <li>pageContext: <%= esc(pageContext.getClass().getSimpleName()) %>; out length class: <%= esc(out.getClass().getSimpleName()) %></li>
  </ul>
</main>
</body></html>
