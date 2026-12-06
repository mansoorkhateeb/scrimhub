package com.scrimhub.service;

import com.scrimhub.dao.AuditDao;
import com.scrimhub.dao.TeamDao;
import com.scrimhub.util.Validator;

import java.security.SecureRandom;
import java.util.Locale;
import java.util.Map;

public class TeamService {
    private final TeamDao dao=new TeamDao();
    private final AuditDao audit=new AuditDao();
    private static final String ALPHABET="ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    public long create(long userId,String name,String tag,String ip){
        name=Validator.trim(name);tag=Validator.upper(tag);
        if(!Validator.teamName(name)||!Validator.teamTag(tag))throw new IllegalArgumentException("Invalid team name or tag");
        if(dao.memberTeamId(userId)!=null)throw new Conflict();
        if(dao.nameOrTagExists(name,tag))throw new Conflict();
        long id=dao.create(name,tag,userId,generateCode());
        audit.add(userId,"TEAM_CREATE","team",id,ip,"Team created");
        return id;
    }
    public Map<String,Object> list(String q,int page,int size){return null;}
    public void rename(long teamId,long callerId,String role,String name,String tag,String ip){
        if(!"ADMIN".equals(role)&&!dao.isCaptain(teamId,callerId))throw new Forbidden();
        name=Validator.trim(name);tag=Validator.upper(tag);
        if(!Validator.teamName(name)||!Validator.teamTag(tag))throw new IllegalArgumentException("Invalid team name or tag");
        dao.rename(teamId,name,tag);audit.add(callerId,"TEAM_RENAME","team",teamId,ip,"Team renamed");
    }
    public void delete(long teamId,long callerId,String role,String ip){
        if(!"ADMIN".equals(role)&&!dao.isCaptain(teamId,callerId))throw new Forbidden();
        dao.delete(teamId);audit.add(callerId,"TEAM_DELETE","team",teamId,ip,"Team deleted");
    }
    public long join(long userId,String code,String ip){
        if(code==null||code.trim().isEmpty())throw new IllegalArgumentException("Join code is required");
        if(dao.memberTeamId(userId)!=null)throw new Conflict();
        long id=dao.join(userId,code.trim().toUpperCase(Locale.ROOT));
        if(id<0)throw new NotFound();
        audit.add(userId,"TEAM_JOIN","team",id,ip,"Joined team");
        return id;
    }
    public void leave(long teamId,long userId,String ip){
        if(dao.isCaptain(teamId,userId))throw new Forbidden();
        if(!teamIdMatches(teamId,userId))throw new Forbidden();
        dao.leave(teamId,userId);audit.add(userId,"TEAM_LEAVE","team",teamId,ip,"Left team");
    }
    public void removeMember(long teamId,long callerId,String role,long memberId,String ip){
        if(!"ADMIN".equals(role)&&!dao.isCaptain(teamId,callerId))throw new Forbidden();
        dao.removeMember(teamId,memberId);audit.add(callerId,"TEAM_KICK","team",teamId,ip,"Member removed");
    }
    public String rotateCode(long teamId,long callerId,String role,String ip){
        if(!"ADMIN".equals(role)&&!dao.isCaptain(teamId,callerId))throw new Forbidden();
        String code=generateCode();dao.rotateCode(teamId,code);audit.add(callerId,"TEAM_CODE_ROTATE","team",teamId,ip,"Join code rotated");return code;
    }
    public String joinCode(long teamId,long callerId,String role){
        if(!"ADMIN".equals(role)&&!dao.isCaptain(teamId,callerId))throw new Forbidden();
        return dao.joinCode(teamId);
    }
    private boolean teamIdMatches(long teamId,long userId){Long actual=dao.memberTeamId(userId);return actual!=null&&actual==teamId;}
    private String generateCode(){SecureRandom r=new SecureRandom();char[] chars=new char[10];for(int i=0;i<chars.length;i++)chars[i]=ALPHABET.charAt(r.nextInt(ALPHABET.length()));return new String(chars);}
    public static class Forbidden extends RuntimeException{}
    public static class Conflict extends RuntimeException{}
    public static class NotFound extends RuntimeException{}
    public TeamDao dao(){return dao;}
}
